// The subscriptions side by side (update 94). One row = [icon, title, a few words, Free, Nova]; true / false or a short text.
// Only what the site really does stands here: add a row when a feature goes live, never before.
(function () {
  var IC = {
    plan: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M11 4v7H3M15 20v-6h6"/>', seats: '<path d="M7 4v9h10V4M5 13h14M7 13v7M17 13v7"/>', copies: '<circle cx="5" cy="12" r="2.5"/><circle cx="12" cy="12" r="2.5"/><circle cx="19" cy="12" r="2.5"/><path d="M7.5 12h2M14.500 12h2"/>',
    sofa: '<path d="M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M3 11h3v4h12v-4h3v7H3zM6 18v2M18 18v2"/>', share: '<circle cx="18" cy="5" r="2.500"/><circle cx="6" cy="12" r="2.500"/><circle cx="18" cy="19" r="2.500"/><path d="M8.200 13.200l7.600 4.500M15.800 6.300l-7.600 4.500"/>', send: '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>',
    sheet: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M4 9h16M4 15h16M10 9v12"/>', star: '<path d="M12 3c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9z"/>', chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M4 7l8 6 8-6"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>', note: '<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/>'
  };
  var ROWS = [
    ['plan', 'Your floor plan', 'Upload the PDF; the desks are found and numbered.', true, true],
    ['seats', 'Automatic seating', 'Press Generate and every team sits together.', true, true],
    ['copies', 'Scenarios', 'Try ideas next to each other.', true, true],
    ['sofa', 'Furniture and rooms', 'Add, move and remove furniture and desks.', true, true],
    ['share', 'Sharing', 'Colleagues edit the plan, or only look.', true, true],
    ['send', 'Downloads', 'The picture and the program, also to Google Drive.', true, true],
    ['sheet', 'Linked program', 'Your teams in a Google Sheet.', 'Refresh it yourself', 'Eden watches it'],
    ['star', 'Eden’s offers', 'When your teams change, Eden offers an updated plan.', false, true],
    ['chat', 'Chat with Eden', 'Write or speak on your plan, and Eden does it.', false, true],
    ['mail', 'Email to Eden', 'Send a change by email; Eden does it and answers.', false, true],
    ['link', 'Eden in your Claude', 'Work on your open plan from your own Claude.', false, true],
    ['note', 'Feedback', 'Tell us what to improve.', '3 a week', '20 a week']
  ];
  function svg(p, c) { return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  function cell(v, c) { return '<td class="' + c + '">' + (v === true ? svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>', 'yes') + '<span class="sr">Yes</span>' : v === false ? '<span class="no" aria-hidden="true">–</span><span class="sr">No</span>' : v) + '</td>'; }
  document.getElementById('rows').innerHTML = ROWS.map(function (r) { return '<tr><th scope="row">' + svg(IC[r[0]], 'ic') + '<span><b>' + r[1] + '</b><small>' + r[2] + '</small></span></th>' + cell(r[3], '') + cell(r[4], 'nova') + '</tr>'; }).join('');
})();
