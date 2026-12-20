# Product Metrics

## North Star

Track **qualified optimization reports per month**: completed reports with at least $1,000 in modeled current monthly API spend and more than $1,000/month in estimated savings. This matches the current UI's high-savings threshold for showing a call-request form. It is a useful north star because it measures the product's core job and produces a plausible Meterline sales conversation, without rewarding empty visits or frequent use. It is not a claim that savings are realized or that every report is a qualified lead. The report may be used only a few times a year, so daily active users would misrepresent value.

## Three input metrics

1. **Workload-to-report completion:** completed reports / unique workload starts. This identifies friction in manual entry, AI extraction, validation, and calculation.
2. **Qualified report rate:** qualified optimization reports / completed reports. Segment by spend band, task type, source, and whether values were user-entered or AI-inferred; use aggregate data and avoid collecting raw workload text in analytics.
3. **Qualified report-to-sales-opportunity rate:** CRM-accepted, scheduled Meterline meetings / qualified reports. The current UI only captures a call request for high-savings results; it does not schedule meetings, so this metric requires a human follow-up and CRM outcome.

## Instrument first

There is no product analytics instrumentation today. Add privacy-conscious events for `workload_started`, `intake_submitted`, `intake_succeeded` or `intake_failed`, `workload_reviewed`, `report_generated`, `share_link_copied`, `x_share_clicked`, `lead_form_started`, and `lead_submitted` with lead kind (`report`, `price_alert`, or `call`). Record an anonymous session ID, timestamp, campaign/referrer, report verdict, and spend band where appropriate; do not send email, company, exact prompt text, or full workload payload to analytics. Keep CRM email and meeting status in the lead system with consent and access controls. Add `meeting_booked` and `opportunity_won` from the CRM, joined through a non-public report identifier.

## Funnel and decision rule

Report the funnel as unique workload starts -> completed reports -> qualified reports -> call requests -> meetings actually booked -> paying Meterline customers. Distinguish request from booking: the application stores a call lead but has no calendar integration. Attribute acquisition with UTMs plus a self-reported “how did you hear about us?” field; deduplicate by report/session and reconcile CRM stages monthly. Publish both counts and conversion rates so small samples are visible.

Reconsider the product direction if, after 300 completed reports and at least 30 user interviews, fewer than 10% meet the qualified-report definition **and** fewer than 2% of qualified reports become scheduled Meterline meetings. That combination would suggest the free calculator attracts low-spend curiosity rather than useful pipeline; interview high-spend users before deciding whether to narrow the audience, improve the cost model, or pivot toward an account-team audit workflow. These thresholds are decision rules to test, not existing performance.