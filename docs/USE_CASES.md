# Moneta use cases

![UML use cases showing visitors, members, administrators and Google Identity outside the Moneta system boundary](figures/use-cases.svg)

[Open the full-size UML diagram](figures/use-cases.svg) · [Acceptance requirements](SRS.md)

## How to read the model

The rectangle labelled **Moneta · Personal finance tracker** is the system boundary; Visitor, Member, Administrator and Google Identity are external actors. Actor associations are solid lines. The hollow-triangle generalization points from Administrator to Member: an administrator inherits the personal-member use cases as well as the privileged administrator use cases. The filled background identifies privileged use cases; it does not grant access. Authorization is enforced by the backend.

An **«include»** relationship is a required sub-use-case, and its dashed arrow points from the including use case to the included use case. In the diagram, Save a transaction and Save a budget include Check category rules; Manage accounts and Edit selected records include Verify admin role. These checks are required parts of the parent operation, not optional extensions.

An **«extend»** relationship adds optional behavior to a complete base use case; its dashed arrow points from the extension to the base. Use Google sign-in extends Sign in and is available only when configured and selected. Export report CSV extends Review monthly report; the report is complete without an export.

## Scenarios and exceptions

| Use case | Actor and precondition | Main outcome | Alternate outcome | SRS |
|---|---|---|---|---|
| UC-01 Register or sign in | Visitor on the public page | Enter account details, obtain a session and open the workspace | Duplicate registration returns 409. Google remains disabled without a client | FR-01–04 |
| UC-02 Maintain ledger | Active member | Choose a category or leave it blank, set date and amount, save and inspect the entry | Wrong-kind category rejects the save. Deleting a category preserves its transactions | FR-06–08 |
| UC-03 Plan spending and savings | Active member | Select a month and expense category, set a limit, then track a separate savings goal | Duplicate monthly limit returns 409. Saving toward a goal leaves ledger totals unchanged | FR-09–10 |
| UC-04 Review month | Active member | Compare income and expenses, inspect six months and optionally export CSV | A failed load offers retry. A successful empty month shows zero | FR-11–12, FR-16 |
| UC-05 Manage accounts | Administrator | Review counts, select an account and change access | A member gets 403. Self-demotion is rejected | FR-13–14 |
| UC-06 Correct a record | Administrator with a selected account | Read the matching owner's record, validate edits and save under the same owner or confirm deletion | Mismatched record returns 404. A member gets 403 | FR-15 |
| UC-08 Review activity | Administrator | Read audit events with actor, target and UTC timestamp | A member gets 403 | FR-15 |
| UC-07 Manage preferences | Visitor for public appearance; active member or administrator for account preferences | Change theme or language. Signed-in actors can also hide their balance and update their profile | Invalid name leaves the persisted profile unchanged | FR-05, FR-17–18 |

The diagram focuses on shared checks and extension points. The scenarios cover the additional goals. Implementation evidence belongs in the [test report](TEST_REPORT.md).


## UML element checklist

- **Actors:** Visitor, Member, Administrator and external Google Identity provider.
- **System boundary:** the labelled Moneta rectangle encloses the use cases; actors remain outside it.
- **Actor generalization:** Administrator specializes Member and therefore inherits the personal workspace use cases.
- **«include»:** Save a transaction → Check category rules; Save a budget → Check category rules; Manage accounts → Verify admin role; Edit selected records → Verify admin role.
- **«extend»:** Use Google sign-in → Sign in; Export report CSV → Review monthly report.
- **Use-case coverage:** registration/sign-in, transaction and category maintenance, budgets, savings goals, reports/CSV, account administration, cross-owner record correction, activity review and preferences are described in the scenarios and linked to numbered SRS requirements.

The SVG linked above is the diagram source committed with this document. The scenarios supplement it with the detailed flows and exceptions; the [SRS](SRS.md) remains the numbered acceptance baseline.
