/**
 * AutoResolve – creates the two Google Forms used in the project report.
 *
 * How to run (about 2 minutes):
 *   1. Open https://script.google.com and click "New project".
 *   2. Delete the sample code, paste this whole file, and click Save.
 *   3. Choose the function "createAllForms" at the top and click Run.
 *   4. Allow the permissions Google asks for (it needs to create forms in your Drive).
 *   5. Open "Execution log": it prints the edit link and the share link of each form.
 * The forms appear in your Google Drive. Share the "share link" with students.
 */

function createAllForms() {
  createSurveyForm();
  createFeedbackForm();
}

function createSurveyForm() {
  var form = FormApp.create('AutoResolve – Public Awareness Survey on College Complaints');
  form.setDescription(
    'We are BCA final-year students building AutoResolve, an online system for raising and tracking ' +
    'complaints in college. This short survey (2 minutes) helps us understand how complaints are ' +
    'handled today. Your answers are used only for our project report.');
  form.setCollectEmail(false);
  form.setProgressBar(true);

  form.addTextItem().setTitle('Name (optional)');
  form.addMultipleChoiceItem().setTitle('Course and year')
    .setChoiceValues(['FY BCA', 'SY BCA', 'TY BCA']).showOtherOption(true).setRequired(true);
  form.addMultipleChoiceItem().setTitle('Have you ever faced a problem in college that you wanted to complain about?')
    .setChoiceValues(['Yes', 'No']).setRequired(true);
  form.addCheckboxItem().setTitle('What kind of problem was it?')
    .setHelpText('Select all that apply.')
    .setChoiceValues(['Classroom', 'Cleaning and housekeeping', 'Computer lab and equipment',
      'Lift and infrastructure', 'Timetable and academic', 'Teacher related', 'Facilities and maintenance'])
    .showOtherOption(true);
  form.addMultipleChoiceItem().setTitle('How do you usually raise a complaint today?')
    .setChoiceValues(['Tell the class teacher in person', 'Written application', 'WhatsApp group',
      'I do not raise it']).showOtherOption(true).setRequired(true);
  form.addMultipleChoiceItem().setTitle('Was your last complaint resolved?')
    .setChoiceValues(['Yes, fully', 'Partly', 'No', 'I have never complained']).setRequired(true);
  form.addMultipleChoiceItem().setTitle('How long did it take to get resolved?')
    .setChoiceValues(['Same day', '2–3 days', 'About a week', 'More than a week', 'Not resolved']);
  form.addMultipleChoiceItem().setTitle('Have you ever not complained because you were afraid your name would be known?')
    .setChoiceValues(['Yes', 'No', 'Sometimes']).setRequired(true);
  form.addMultipleChoiceItem().setTitle('Would you use an online system to raise and track complaints?')
    .setChoiceValues(['Yes', 'Maybe', 'No']).setRequired(true);
  form.addCheckboxItem().setTitle('Which features matter most to you?')
    .setHelpText('Select all that apply.')
    .setChoiceValues(['Anonymous complaints', 'Tracking the status of my complaint',
      'Deadline and escalation if not resolved', 'Uploading photo or file evidence', 'Notifications']);
  form.addMultipleChoiceItem().setTitle('Should a system automatically send each complaint to the right person (teacher / HOD / principal)?')
    .setChoiceValues(['Yes', 'No', 'Not sure']).setRequired(true);
  form.addParagraphTextItem().setTitle('Any suggestions?');

  logForm(form);
}

function createFeedbackForm() {
  var form = FormApp.create('AutoResolve – Website Feedback');
  form.setDescription(
    'Thank you for trying AutoResolve, our BCA final-year project. Please rate your experience. ' +
    'Your answers are used only for our project report.');
  form.setCollectEmail(false);

  form.addMultipleChoiceItem().setTitle('Your role while testing')
    .setChoiceValues(['Student', 'Teacher']).showOtherOption(true).setRequired(true);
  rating(form, 'Ease of registering and signing in');
  rating(form, 'Ease of raising a complaint');
  rating(form, 'Clarity of the status timeline');
  rating(form, 'Look and design of the website');
  form.addMultipleChoiceItem().setTitle('Did it work well on your mobile?')
    .setChoiceValues(['Yes', 'Partly', "Didn't try"]).setRequired(true);
  form.addMultipleChoiceItem().setTitle('Was the complaint sent to the right person?')
    .setChoiceValues(['Yes', 'No', 'Not sure']).setRequired(true);
  form.addMultipleChoiceItem().setTitle('Would you prefer this over the current way of complaining?')
    .setChoiceValues(['Yes', 'Maybe', 'No']).setRequired(true);
  rating(form, 'Overall rating');
  form.addParagraphTextItem().setTitle('What should we improve?');

  logForm(form);
}

function rating(form, title) {
  form.addScaleItem().setTitle(title).setBounds(1, 5)
    .setLabels('Very poor', 'Excellent').setRequired(true);
}

function logForm(form) {
  Logger.log(form.getTitle());
  Logger.log('  Edit link:  ' + form.getEditUrl());
  Logger.log('  Share link: ' + form.getPublishedUrl());
}
