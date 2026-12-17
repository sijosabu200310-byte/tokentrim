export function getReportSaveMessage(emailSent: boolean): string {
  return emailSent
    ? "Saved. We emailed you the report link."
    : "Saved. We could not send the email right now, so copy your report link below.";
}