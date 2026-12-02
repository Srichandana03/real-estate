// English — the source text and the fallback for every other language.
// Keys are grouped by area. Values may contain {placeholders}; a function value receives the
// variables (used for plurals).
export default {
  // language switcher
  'lang.label': 'Language',
  // main navigation
  'nav.home': 'Home', 'nav.buy': 'Buy', 'nav.rent': 'Rent', 'nav.lease': 'Lease Land', 'nav.plantation': 'Plantation', 'nav.projects': 'Projects',
  'nav.investment': 'Investment', 'nav.about': 'About Us', 'nav.contact': 'Contact', 'nav.list': 'List your property', 'nav.saved': 'Saved',
  'nav.account': 'My account', 'nav.login': 'Login / Register', 'nav.openMenu': 'Open menu', 'nav.closeMenu': 'Close menu',
  // calls to action
  'cta.enquire': 'Enquire now', 'cta.call': 'Call now', 'cta.whatsapp': 'WhatsApp', 'cta.visit': 'Schedule site visit',
  // result pages
  'list.found': ({ n }) => (n === 1 ? '{n} listing found' : '{n} listings found'), 'list.searching': 'Searching…', 'list.filters': 'Filters',
  'list.clear': 'Clear all filters', 'list.sortBy': 'Sort by', 'list.saveSearch': 'Save search', 'list.show': ({ n }) => (n === 1 ? 'Show {n} listing' : 'Show {n} listings'),
  'list.none': 'Nothing matches these filters', 'list.noneText': 'Widen the budget or area, or clear the filters to see every listing.',
  // recommendations
  'reco.title': 'Recommended for you', 'reco.subtitle': 'Picked from published listings using what you have viewed, saved and searched for.', 'reco.why': 'Why:',
  // chatbot
  'chat.open': 'Ask TerraVana', 'chat.title': 'Ask us', 'chat.subtitle': 'Answers come from our listings and site FAQs.',
  'chat.placeholder': 'e.g. 2 BHK for rent in Hyderabad', 'chat.send': 'Send', 'chat.close': 'Close chat',
  'chat.hello': 'Hi! I can find published listings or answer questions about site visits, listing your property and plantation profit sharing.',
  'chat.handoff': 'Pass this to our team', 'chat.handoffTitle': 'Leave your details and we will call you back', 'chat.handoffSend': 'Send to the team',
  'chat.handoffDone': 'Thanks — your question is with our team. Reference {id}.', 'chat.seeAll': 'See all', 'chat.source': 'From our FAQ',
  'chat.s1': '2 BHK for rent in Hyderabad', 'chat.s2': 'Land for lease', 'chat.s3': 'Is the 50:50 share guaranteed?',
};
