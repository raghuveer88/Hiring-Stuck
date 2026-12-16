// Default settings for the stuck candidates tool.
// Every value here can be changed on the Settings screen (saved on this computer)
// or by loading a backup file. Nothing here can make a candidate disappear:
// unknown statuses and bad dates always go to "Needs a check".
//
// Loaded by index.html as a plain <script>, and by Node with require().
(function (root, factory) {
  var settings = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = settings;
  else (root.StuckTool = root.StuckTool || {}).defaultSettings = settings;
})(this, function () {
  'use strict';

  return {
    version: 1,

    // 1. Company. The office manager gets the "No manager" list and is named in every email.
    company: {
      name: 'Sample Home Services',
      officeManagerName: 'Office Manager',
      officeManagerEmail: 'office@example.com'
    },

    // Hiring managers. "name" must match the export; "aliases" catch other spellings.
    // Emails start empty on purpose: the Check screen asks for them once.
    managers: [],

    // The stages a status can belong to. limitDays: stuck when MORE than this many days.
    // null means never stuck. Order matters: it is "how far along" for conflicting records.
    stages: [
      { key: 'new',            label: 'New application',       turn: 'company',   limitDays: 7 },
      { key: 'assessmentSent', label: 'Assessment sent',       turn: 'candidate', limitDays: 7 },
      { key: 'assessmentDone', label: 'Assessment done',       turn: 'company',   limitDays: 2 },
      { key: 'interviewAsked', label: 'Interview invited',     turn: 'candidate', limitDays: 2 },
      { key: 'interviewBooked',label: 'Interview booked',      turn: 'company',   limitDays: 7 },
      { key: 'offerOut',       label: 'Offer out',             turn: 'candidate', limitDays: 7 },
      { key: 'onHold',         label: 'On hold',               turn: 'onPurpose', limitDays: 30 },
      { key: 'hired',          label: 'Hired',                 turn: 'closed',    limitDays: null },
      { key: 'rejected',       label: 'Rejected or withdrawn', turn: 'closed',    limitDays: null }
    ],

    // 2. Every status this company uses. Names match ignoring capitals and extra spaces.
    statuses: [
      { name: 'New candidate', aliases: ['New', 'Applied'], stage: 'new',
        reason: 'Nobody has reviewed this application',
        action: 'Review: send the assessment or reject' },
      { name: 'Send Assessment', aliases: ['Assessment Sent'], stage: 'assessmentSent',
        reason: 'Assessment not done after a week',
        action: 'Check the assessment was sent, then nudge the candidate' },
      { name: 'Assessment Completed', aliases: ['Assessment Complete'], stage: 'assessmentDone',
        reason: 'Finished the assessment, nobody has followed up',
        action: 'Call to set up an interview' },
      { name: 'Interview Requested', aliases: ['Interview Invited'], stage: 'interviewAsked',
        reason: 'Invited to interview but has not booked',
        action: 'Call or text, and resend the booking link' },
      { name: 'Interview Scheduled', aliases: ['Interview Booked'], stage: 'interviewBooked',
        reason: 'Interview has probably happened, but no result is recorded',
        action: 'Record the interview result: offer or reject' },
      { name: 'Offer Sent', aliases: ['Offer Made'], stage: 'offerOut',
        reason: 'No answer to the offer',
        action: 'Follow up on the offer' },
      { name: 'Hired', aliases: [], stage: 'hired', reason: '', action: '' },
      { name: 'Rejected', aliases: ['Withdrawn'], stage: 'rejected', reason: '', action: '' }
    ],

    // 3. Reading the file. Columns are found by name; capitals, spaces and punctuation are ignored.
    columns: {
      status:     ['Status', 'Stage', 'Current Status'],
      name:       ['Candidate Name', 'Name', 'Full Name', 'Candidate'],
      email:      ['Email', 'Email Address', 'Candidate Email'],
      statusDate: ['Status Date', 'Status Changed', 'Last Status Change'],
      manager:    ['Hiring Manager', 'Manager'],
      job:        ['Job Title', 'Job', 'Position', 'Role'],
      score:      ['Assessment Score', 'Score'],
      phone:      ['Phone', 'Phone Number', 'Mobile']
    },

    // How to read dates like 11/12/2026. 'monthFirst' (US) or 'dayFirst'.
    dateOrder: 'monthFirst',

    // 4. Matching people and records.
    matching: {
      // When one person has two records for the same job: 'newer' status date wins, or 'furtherAlong'.
      conflictKeep: 'newer',
      showAlsoApplied: true
    },

    // 5. Special rules.
    rules: {
      // A score means the assessment is done, even if the status says Send Assessment.
      scoreMeansDone: true,
      scoreStatuses: ['assessmentSent'],
      scoreReason: 'Has a score, but the status was never updated',
      scoreAction: 'Update the status and call: score is in, status says Send Assessment',
      considerClosingAfterDays: 45,
      countDays: 'calendar', // 'calendar' or 'working'
      oldFileNoteDays: 3,
      lookAheadDays: 7
    },

    // 6. Candidates with no hiring manager. 'officeManager', or 'perJob' using the map below.
    noManager: {
      sendTo: 'officeManager',
      perJob: {} // e.g. { 'Electrician': 'Mike Torres' }
    },

    // Emails. Words in braces are filled in for each manager.
    email: {
      subject: 'Candidates waiting on a next step (as of {as_of_date})',
      opening: 'Hi {manager_first_name}, these candidates have been waiting on a next step as of {as_of_date}. Longest wait first.',
      closing: 'Questions about this list? Reply to {office_manager_name}.',
      includeComingUp: true,
      includeNeedsCheck: true,
      skipEmpty: true
    }
  };
});
