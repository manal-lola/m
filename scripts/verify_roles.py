"""Browser proof for both roles against a disposable local SQLite database.

Build frontend first. Requires Python Playwright and Chromium.
Optional CHROMIUM_PATH and NODE_BIN point to locally installed executables.
Only disposable accounts are used; credentials and token values are never printed.
"""
import os
import pathlib
import secrets
import socket
import subprocess
import tempfile
import time
import urllib.request
import re
from datetime import date
from playwright.sync_api import sync_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / "docs/evidence/roles"
EVIDENCE.mkdir(parents=True, exist_ok=True)
MONTH = date.today().isoformat()[:7]
DAY = date.today().isoformat()
ADMIN_EMAIL = "demo-admin@example.test"
USER_EMAIL = "demo-user@example.test"
admin_password = secrets.token_urlsafe(24)
user_password = secrets.token_urlsafe(24)

def passed(identifier, description):
    print(f"PASS {identifier} {description}", flush=True)

def nav(page, label):
    page.locator(".side-nav").get_by_role("button", name=label, exact=True).click()

def login(page, base, email, password, expected):
    page.goto(base + "/#/login")
    page.locator('form input[type=email]').fill(email)
    page.locator('form input[type=password]').fill(password)
    page.locator("form button[type=submit]").click()
    expect(page).to_have_url(base + "/" + expected)

def confirm(page, accept=True):
    page.once("dialog", lambda dialog: dialog.accept() if accept else dialog.dismiss())

def capture(page, filename):
    notice = page.get_by_role("button", name="Dismiss", exact=True)
    if notice.count() and notice.first.is_visible():
        notice.first.click()
    # Let the real Recharts drawing finish before collecting proof.
    page.wait_for_timeout(900)
    page.screenshot(path=str(EVIDENCE / filename), type="jpeg", quality=85, animations="disabled", full_page=False)

def dialog(page):
    return page.get_by_role("dialog")

def save_record(page):
    dialog(page).get_by_role("button", name="Save changes").click()
    expect(dialog(page)).to_have_count(0)

def find_named(page, label):
    return page.get_by_role("button", name=label, exact=True)

def open_detail(page, name):
    find_named(page,name).click()
    expect(dialog(page).get_by_role("heading",name=name,exact=True)).to_be_visible()

def row(page, name):
    return page.get_by_role("row").filter(has_text=re.compile(re.escape(name)))

def token(page):
    return page.evaluate("sessionStorage.getItem('moneta_token') || localStorage.getItem('moneta_token')")

def api(page, base, path, method="GET", body=None, expected=200, auth=None):
    headers = {"Authorization": "Bearer "+(auth or token(page))}
    r=page.request.fetch(base+"/api"+path, method=method, headers=headers, data=body)
    assert r.status==expected, f"{method} {path} expected {expected}, got {r.status}"
    return r.json()["data"] if expected!=204 else None

def seed_four(page, base, prefix):
    cat=api(page,base,"/categories","POST",{"name":prefix+" category","kind":"expense"},201)
    tx=api(page,base,"/transactions","POST",{"title":prefix+" payment","kind":"expense","amount":22.50,"date":DAY,"category_id":cat["id"],"note":"Isolated browser fixture"},201)
    budget=api(page,base,"/budgets","POST",{"category_id":cat["id"],"month":MONTH,"amount":120},201)
    goal=api(page,base,"/goals","POST",{"name":prefix+" goal","target":500,"saved":20},201)
    return {"transactions":tx,"budgets":budget,"goals":goal,"categories":cat}

def run(base, browser):
    user=browser.new_page(viewport={"width":1440,"height":1000})
    admin=browser.new_page(viewport={"width":1440,"height":1000})
    user.set_default_timeout(12000);admin.set_default_timeout(12000)
    # Public registration and actual login with a generated password.
    user.goto(base+"/#/register")
    user.locator('input[autocomplete=name]').fill("Demo User")
    user.locator('form input[type=email]').fill(USER_EMAIL)
    user.locator('form input[type=password]').fill(user_password)
    user.locator("form button[type=submit]").click()
    expect(user).to_have_url(base+"/#/app/overview")
    user.locator(".logout").click()
    expect(user).to_have_url(base+"/#/home")
    login(user,base,USER_EMAIL,user_password,"#/app/overview")
    expect(user.locator(".breadcrumb")).to_contain_text("User")
    expect(user.locator(".side-nav")).not_to_contain_text("Admin")
    passed("B01","registration and normal user login open personal dashboard without admin navigation")

    login(admin,base,ADMIN_EMAIL,admin_password,"#/admin/overview")
    expect(admin.get_by_role("heading",name="Admin dashboard")).to_be_visible()
    expect(admin.locator(".admin-badge")).to_have_text("Admin")
    expect(admin.locator(".side-nav")).to_contain_text("Activity log")
    passed("B02","administrator login opens separate overview with Admin badge and admin menu")

    own_admin=seed_four(admin,base,"Admin fixture")
    # Guard both hash and server deep links. Keep the normal session intact.
    for path in ["/#/admin/users","/#/admin/content","/#/app/admin","/admin/activity"]:
        user.goto(base+path)
        expect(user).to_have_url(base+"/#/app/overview")
        expect(user.locator(".side-nav")).not_to_contain_text("Admin")
    assert user.request.get(base+"/api/admin/stats",headers={"Authorization":"Bearer "+token(user)}).status==403
    passed("B03","direct admin paths redirect normal user; live admin API 403")

    nav(user,"Categories")
    find_named(user,"Add category").click()
    dialog(user).get_by_label("Category name").fill("Demo travel")
    save_record(user)
    open_detail(user,"Demo travel")
    dialog(user).get_by_role("button",name="Edit record").click()
    dialog(user).get_by_label("Category name").fill("Demo travel edited")
    save_record(user)
    expect(find_named(user,"Demo travel edited")).to_be_visible()
    expect(find_named(user,"Admin fixture category")).to_have_count(0)
    passed("B04","normal user creates, views and edits own category; admin category absent")

    nav(user,"Transactions")
    find_named(user,"New transaction").click()
    dialog(user).get_by_label("What was it for?").fill("Demo commute")
    dialog(user).get_by_label("Amount (USD)").fill("15")
    dialog(user).get_by_label("Category",exact=True).select_option(label="Demo travel edited")
    save_record(user)
    open_detail(user,"Demo commute")
    dialog(user).get_by_role("button",name="Edit record").click()
    dialog(user).get_by_label("What was it for?").fill("Demo commute edited")
    save_record(user)
    expect(find_named(user,"Demo commute edited")).to_be_visible()
    expect(find_named(user,"Admin fixture payment")).to_have_count(0)
    capture(user,"user-transactions.jpg")
    passed("B05","normal user creates, views and edits own transaction; admin transaction absent")

    nav(user,"Budgets")
    find_named(user,"Set a budget").click()
    dialog(user).get_by_label("Amount (USD)").fill("100")
    dialog(user).get_by_label("Category",exact=True).select_option(label="Demo travel edited")
    save_record(user)
    open_detail(user,"Demo travel edited")
    dialog(user).get_by_role("button",name="Edit record").click()
    dialog(user).get_by_label("Amount (USD)").fill("125")
    save_record(user)
    expect(user.locator(".budget-card").filter(has_text="Demo travel edited")).to_contain_text("$125.00")
    expect(find_named(user,"Admin fixture category")).to_have_count(0)
    passed("B06","normal user creates, views and edits own budget; admin budget absent")

    nav(user,"Savings goals")
    find_named(user,"New goal").click()
    dialog(user).get_by_label("Goal name").fill("Demo holiday")
    dialog(user).get_by_label("Target amount (USD)").fill("350")
    dialog(user).get_by_label("Saved amount (USD)").fill("30")
    save_record(user)
    open_detail(user,"Demo holiday")
    dialog(user).get_by_role("button",name="Edit record").click()
    dialog(user).get_by_label("Goal name").fill("Demo holiday edited")
    save_record(user)
    expect(find_named(user,"Demo holiday edited")).to_be_visible()
    expect(find_named(user,"Admin fixture goal")).to_have_count(0)
    passed("B07","normal user creates, views and edits own goal; admin goal absent")

    nav(user,"Reports")
    expect(user.get_by_role("heading",name="Monthly report")).to_be_visible()
    assert api(user,base,"/summary?month="+MONTH)["expense_cents"]==1500
    expect(user.locator("main")).to_contain_text("$15.00")
    nav(user,"Settings")
    expect(user.get_by_label("Display name")).to_have_value("Demo User")
    expect(user.get_by_label("Email address")).to_have_value(USER_EMAIL)
    user.get_by_label("Display name").fill("Demo User Updated")
    user.get_by_role("button",name="Save profile").click()
    expect(user.get_by_text("Profile saved successfully.",exact=True).first).to_be_visible()
    nav(user,"Overview")
    expect(user.locator(".breadcrumb")).to_contain_text("User")
    expect(user.locator("main")).to_contain_text("Demo")
    capture(user,"user-overview.jpg")
    passed("B08","own report total and settings, profile save, personal overview")

    for menu,button in [("Transactions","Delete Demo commute edited"),("Budgets","Delete Demo travel edited"),("Savings goals","Delete goal"),("Categories","Delete Demo travel edited")]:
        nav(user,menu)
        confirm(user)
        user.get_by_role("button",name=button,exact=True).click()
        expect(user.get_by_role("button",name=button,exact=True)).to_have_count(0)
    passed("B09","normal user confirms deletion of all four own record types through UI")

    managed=seed_four(user,base,"Member fixture")
    admin.reload()
    expect(admin.locator(".admin-stats")).to_contain_text("2")
    for label,value in [("Total users","2"),("Transactions","2"),("Budgets","2"),("Categories","22"),("Savings goals","2")]:
        expect(admin.locator(".stat-card").filter(has=admin.get_by_text(label,exact=True))).to_contain_text(value)
    capture(admin,"admin-overview.jpg")
    passed("B10","admin overview displays correct system-wide users and per-type counts")

    nav(admin,"Users")
    admin.get_by_label("Search by name or email").fill(USER_EMAIL)
    target=row(admin,USER_EMAIL)
    expect(target).to_have_count(1)
    expect(row(admin,ADMIN_EMAIL)).to_have_count(0)
    target.get_by_role("button",name="View").click()
    expect(dialog(admin).get_by_text(USER_EMAIL,exact=True)).to_be_visible()
    dialog(admin).get_by_role("button",name="Edit account").click()
    dialog(admin).get_by_label("Name").fill("Demo User Managed")
    dialog(admin).get_by_role("button",name="Save account").click()
    expect(target).to_contain_text("Demo User Managed")
    admin.get_by_label("Search by name or email").fill("")
    expect(row(admin,ADMIN_EMAIL).get_by_role("button",name="Block",exact=True)).to_be_disabled()
    row(admin,ADMIN_EMAIL).get_by_role("button",name="Edit").click()
    expect(dialog(admin).get_by_label("Role")).to_be_disabled()
    dialog(admin).get_by_role("button",name="Cancel").click()
    capture(admin,"admin-users.jpg")
    passed("B11","user search, account view, edit, and own block/demotion controls disabled")

    # Role change confirmation: cancel then save. The revoked member session cannot access API.
    target=row(admin,USER_EMAIL)
    target.get_by_role("button",name="Edit").click()
    dialog(admin).get_by_label("Role").select_option("admin")
    confirm(admin,False)
    dialog(admin).get_by_role("button",name="Save account").click()
    expect(dialog(admin)).to_be_visible()
    assert api(admin,base,"/admin/users/"+str(managed["categories"]["user_id"]))["role"]=="user"
    confirm(admin)
    dialog(admin).get_by_role("button",name="Save account").click()
    expect(target.locator(".admin-role-chip")).to_have_text("Admin")
    user.goto(base+"/#/app/overview")
    user.reload()
    expect(user).to_have_url(base+"/#/login")
    login(user,base,USER_EMAIL,user_password,"#/admin/overview")
    expect(user.locator(".admin-badge")).to_have_text("Admin")
    target.get_by_role("button",name="Edit").click()
    dialog(admin).get_by_label("Role").select_option("user")
    confirm(admin)
    dialog(admin).get_by_role("button",name="Save account").click()
    expect(target.locator(".admin-role-chip")).to_have_text("User")
    user.reload()
    expect(user).to_have_url(base+"/#/login")
    confirm(admin)
    target.get_by_role("button",name="Block",exact=True).click()
    expect(target).to_contain_text("Blocked")
    user.locator('form input[type=email]').fill(USER_EMAIL)
    user.locator('form input[type=password]').fill(user_password)
    user.locator("form button[type=submit]").click()
    expect(user.get_by_text("Invalid email or password",exact=True).first).to_be_visible()
    confirm(admin)
    target.get_by_role("button",name="Unblock",exact=True).click()
    expect(target).to_contain_text("Active")
    login(user,base,USER_EMAIL,user_password,"#/app/overview")
    passed("B12","role change cancel/confirm, promoted login, demotion, block denies login and unblock restores login")

    nav(admin,"Content")
    expect(row(admin,"Member fixture payment")).to_contain_text(USER_EMAIL)
    expect(row(admin,"Admin fixture payment")).to_contain_text(ADMIN_EMAIL)
    capture(admin,"admin-content.jpg")
    admin.get_by_label("Filter by owner").select_option(str(managed["categories"]["user_id"]))
    expect(row(admin,"Admin fixture payment")).to_have_count(0)
    passed("B13","global content shows both owners and supports owner filter")
    # Edit and delete in safe dependency order. Category is last.
    for label,kind,name in [("Transactions","transactions","Member fixture payment"),("Budgets","budgets","Member fixture category"),("Savings goals","goals","Member fixture goal"),("Categories","categories","Member fixture category")]:
        admin.get_by_role("button",name=label,exact=True).click()
        admin.get_by_label("Search records").fill(name)
        r=row(admin,name)
        expect(r).to_have_count(1)
        expect(r).to_contain_text(USER_EMAIL)
        r.get_by_role("button",name="View",exact=True).click()
        expect(dialog(admin).get_by_text(re.compile(USER_EMAIL))).to_be_visible()
        dialog(admin).get_by_role("button",name="Edit record").click()
        if kind=="transactions":
            dialog(admin).get_by_label("Amount (USD)").fill("42")
        elif kind=="budgets":
            dialog(admin).get_by_label("Amount (USD)").fill("180")
        elif kind=="goals":
            dialog(admin).get_by_label("Saved amount (USD)").fill("45")
        else:
            # Search remains based on the stable prefix after this edit.
            dialog(admin).get_by_label("Category name").fill(name+" revised")
        confirm(admin)
        save_record(admin)
        owner=managed[kind]["user_id"]
        identifier=managed[kind]["id"]
        saved=api(admin,base,f"/admin/users/{owner}/{kind}/{identifier}")
        assert saved["user_id"]==owner
        if kind=="transactions": assert saved["amount_cents"]==4200
        if kind=="budgets": assert saved["amount_cents"]==18000
        if kind=="goals": assert saved["saved_cents"]==4500
        if kind=="categories": assert saved["name"]==name+" revised"
        confirm(admin,False)
        r.get_by_role("button",name="Delete",exact=True).click()
        expect(r).to_have_count(1)
        confirm(admin)
        r.get_by_role("button",name="Delete",exact=True).click()
        expect(r).to_have_count(0)
        api(admin,base,f"/admin/users/{owner}/{kind}/{identifier}",expected=404)
        api(admin,base,f"/admin/users/{own_admin[kind]['user_id']}/{kind}/{own_admin[kind]['id']}")
        passed("B14-"+kind,"admin views owner, edits, cancels deletion, confirms deletion; other owner's record remains")

    nav(admin,"Activity log")
    expect(admin.get_by_role("heading",name="Activity log")).to_be_visible()
    expect(admin.get_by_text("Deleted record",exact=True).first).to_be_visible()
    expect(admin.locator(".data-table")).to_contain_text("Administrator")
    actions=api(admin,base,"/admin/activity")
    assert all(x["actor_name"]=="Administrator" for x in actions if "admin_user_update" in x["action"])
    for kind in managed:
        assert any(x["action"].startswith("admin_record_delete:"+kind+":") for x in actions)
    capture(admin,"admin-activity.jpg")
    passed("B15","activity log renders real admin actions, actor, time and target")
    nav(admin,"Personal workspace")
    expect(admin).to_have_url(base+"/#/app/overview")
    expect(admin.locator(".side-nav")).to_contain_text("Admin workspace")
    nav(admin,"Admin workspace")
    expect(admin).to_have_url(base+"/#/admin/overview")
    passed("B16","admins retain personal workspace with explicit return to admin mode")

    # Responsive visibility and role guards on a narrow viewport.
    admin.set_viewport_size({"width":390,"height":844})
    admin.get_by_role("button",name="Open menu").click()
    expect(admin.locator(".side-nav").get_by_role("button",name="Activity log")).to_be_visible()
    capture(admin,"admin-mobile.jpg")
    passed("B17","admin navigation opens on mobile")
    print("BROWSER SUITE PASSED",flush=True)

if __name__=="__main__":
    assert (ROOT/"frontend/dist/index.html").is_file(), "Run npm run build --prefix frontend first"
    with socket.socket() as sock:
        sock.bind(("127.0.0.1",0))
        port=sock.getsockname()[1]
    base=f"http://127.0.0.1:{port}"
    with tempfile.TemporaryDirectory(prefix="moneta-role-browser-") as tmp:
        env={**os.environ,"NODE_ENV":"production","DATABASE_PATH":str(pathlib.Path(tmp)/"roles.db"),
             "PORT":str(port),"JWT_SECRET":secrets.token_hex(48),"ADMIN_EMAIL":ADMIN_EMAIL,
             "ADMIN_PASSWORD":admin_password,"CLIENT_ORIGIN":base}
        # No real deployment settings or credentials are used.
        env.pop("GOOGLE_CLIENT_ID",None)
        with open(pathlib.Path(tmp)/"server.log","w+") as log:
            server=subprocess.Popen([os.environ.get("NODE_BIN","node"),"backend/src/server.js"],cwd=ROOT,env=env,stdout=log,stderr=log)
            try:
                for _ in range(80):
                    try:
                        with urllib.request.urlopen(base+"/api/health",timeout=0.5) as res:
                            if res.status==200:break
                    except Exception: time.sleep(0.25)
                else: raise RuntimeError("Local app did not start")
                with sync_playwright() as p:
                    options={"headless":True,"args":["--no-sandbox"]}
                    if os.environ.get("CHROMIUM_PATH"):options["executable_path"]=os.environ["CHROMIUM_PATH"]
                    browser=p.chromium.launch(**options)
                    try:run(base,browser)
                    finally:browser.close()
            finally:
                server.terminate()
                try:server.wait(timeout=10)
                except subprocess.TimeoutExpired:server.kill();server.wait()
