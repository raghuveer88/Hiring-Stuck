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
    version: 2,

    // 1. Company. The office manager gets the "No manager" list and is named in every email.
    // Empty on purpose: the page asks for them on the first visit, and nothing
    // made up ever goes into an email as if it were hers.
    company: {
      name: '',
      officeManagerName: '',
      officeManagerEmail: ''
    },

    // Hiring managers. "name" must match the export; "aliases" catch other spellings.
    // Emails start empty on purpose: the Check screen asks for them once.
    managers: [],

    // 2. The hiring stages, in the order candidates move through them. The order
    // matters: it decides which record is "further along" (DEFINITION decision 11).
    // limitDays: stuck when MORE than this many days. closed: hired or rejected,
    // never stuck (limitDays null). reason and action are what managers are told.
    // A company can rename, reorder and add stages. Hired and Rejected must stay,
    // and so must Assessment sent and Assessment done while the score rule is on.
    stages: [
      { key: 'new', label: 'New application', limitDays: 7, closed: false,
        reason: 'Nobody has reviewed this application',
        action: 'Review: send the assessment or reject' },
      { key: 'assessmentSent', label: 'Assessment sent', limitDays: 7, closed: false,
        reason: 'Assessment not done after a week',
        action: 'Check the assessment was sent, then nudge the candidate' },
      { key: 'assessmentDone', label: 'Assessment done', limitDays: 2, closed: false,
        reason: 'Finished the assessment, nobody has followed up',
        action: 'Call to set up an interview' },
      { key: 'interviewAsked', label: 'Interview invited', limitDays: 2, closed: false,
        reason: 'Invited to interview but has not booked',
        action: 'Call or text, and resend the booking link' },
      { key: 'interviewBooked', label: 'Interview booked', limitDays: 7, closed: false,
        reason: 'Interview has probably happened, but no result is recorded',
        action: 'Record the interview result: offer or reject' },
      { key: 'offerOut', label: 'Offer out', limitDays: 7, closed: false,
        reason: 'No answer to the offer',
        action: 'Follow up on the offer' },
      { key: 'onHold', label: 'On hold', limitDays: 30, closed: false,
        reason: 'On hold for over a month',
        action: 'Check whether it is still on hold' },
      { key: 'hired', label: 'Hired', limitDays: null, closed: true, reason: '', action: '' },
      { key: 'rejected', label: 'Rejected or withdrawn', limitDays: null, closed: true, reason: '', action: '' }
    ],

    // Every status name the export uses, and the stage it belongs to. Names match
    // ignoring capitals and extra spaces. A status may set its own "reason" and
    // "action"; without them it uses its stage's.
    statuses: [
      { name: 'New candidate', aliases: ['New', 'Applied'], stage: 'new' },
      { name: 'Send Assessment', aliases: ['Assessment Sent'], stage: 'assessmentSent' },
      { name: 'Assessment Completed', aliases: ['Assessment Complete'], stage: 'assessmentDone' },
      { name: 'Interview Requested', aliases: ['Interview Invited'], stage: 'interviewAsked' },
      { name: 'Interview Scheduled', aliases: ['Interview Booked'], stage: 'interviewBooked' },
      { name: 'Offer Sent', aliases: ['Offer Made'], stage: 'offerOut' },
      { name: 'On Hold', aliases: ['Paused'], stage: 'onHold' },
      { name: 'Hired', aliases: [], stage: 'hired' },
      { name: 'Rejected', aliases: ['Withdrawn'], stage: 'rejected' }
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
      // When one person has two records for the same job: 'furtherAlong' (the stage further along
      // wins, then the newer status date), or 'newer' (the newer status date wins, then the stage).
      conflictKeep: 'furtherAlong',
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
      // "Needs a check" is always in the emails: no setting can make a candidate disappear.
      includeComingUp: true,
      skipEmpty: true
    }
  };
});
