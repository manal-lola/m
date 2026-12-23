# Moneta use cases

![UML use cases showing visitors, members, administrators and Google Identity outside the Moneta system boundary](figures/use-cases.svg)

[Open the full-size UML diagram](figures/use-cases.svg) · [Acceptance requirements](SRS.md)

## How to read the model

The rectangle bounds Moneta. Stick figures outside it participate in the goals shown as ellipses. The hollow triangle points from Administrator to Member because an administrator also has a personal workspace. The filled background identifies privileged operations. It does not grant access.

An **«include»** arrow points to required behavior. Every transaction save checks the category rule, even when the answer is “no category”. Every budget needs an expense category. Administrative operations check the current role. The role verification guide records the expanded content and activity workflows.

An **«extend»** arrow points to the base use case. At the sign-in method choice, Google is available only when configured and selected. While reviewing a monthly report, the member may choose to download CSV. The report is complete without an export.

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
| UC-07 Manage preferences | Member, or visitor for public settings | Change theme or language. Members can also hide their balance and update their profile | Invalid name leaves the persisted profile unchanged | FR-05, FR-17–18 |

The diagram focuses on shared checks and extension points. The scenarios cover the additional goals. Implementation evidence belongs in the [test report](TEST_REPORT.md).
