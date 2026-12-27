export const topics = {
  trips: 'Trips & searches',
  payments: 'Bookings & wallet',
  esim: 'eSIM',
  sharing: 'Friends & reminders',
  account: 'Account & privacy',
};
export type Topic = keyof typeof topics;

type Guide = {
  topic: Topic;
  question: string;
  answer: string;
  keywords: string;
  link: [string, string];
};

export const guides: Guide[] = [
  {
    topic: 'trips',
    question: 'How do I save a trip and find it again?',
    answer:
      'Select Save next to the accommodation in Current searches. Open Your trips → Saved and choose the stay to see its itinerary. Search chat shows past searches with their other recommendations. Use the same account, browser and device where you saved the trip.',
    keywords: 'missing lost history favorite hotel list',
    link: ['View saved trips', '/account/trips?tab=saved'],
  },
  {
    topic: 'payments',
    question: 'Why is my payment still in the holding cart?',
    answer:
      'Open Wallets → Holding cart. If you already paid, choose Check payment before trying again. A deposit only increases your balance when payment is verified. If the charge appears twice or is still pending, send the order reference and date to support, not your card details.',
    keywords: 'money missing deposit budget stripe charged twice duplicate pending payment failed',
    link: ['Check my wallet', '/account/wallet'],
  },
  {
    topic: 'esim',
    question: 'Why won’t my eSIM connect after arrival?',
    answer:
      'Check that your plan covers this country, has data left and has not expired. Select the installed eSIM for mobile data, enable roaming on that line and try automatic network selection. If it fails, try a network listed for the country. A test plan does not provide mobile service.',
    keywords: 'esim no internet data not working signal network connection offline activation',
    link: ['Check my eSIM', '/account/esim'],
  },
  {
    topic: 'payments',
    question: 'Where can I check a booking or request a change?',
    answer:
      'Open Your trips → Plan & booking and check the order status. A saved stay, estimated price or pending payment is not a confirmed reservation. For a cancellation, refund or date change, use the provider contact and terms in your booking confirmation. For an order error, include its reference in a support request.',
    keywords: 'bookings cancel refund reservation event activity hotel receipt confirmation',
    link: ['Review bookings', '/account/trips?tab=booking'],
  },
  {
    topic: 'account',
    question: 'I forgot my password. How can I sign in?',
    answer:
      'Choose the email code option on the sign-in page. Check your inbox and spam folder for the eight-digit code. If needed, use Resend code and enter the latest one. Complete device verification if prompted. Once signed in, manage your password in Account security.',
    keywords: 'reset login log in locked out verification otp email not received',
    link: ['Manage sign-in', '/account/security'],
  },
  {
    topic: 'sharing',
    question: 'How do I turn on activity reminders?',
    answer:
      'Save a trip first. Under Notifications, choose the trip, select email or text, and verify your phone for SMS. Select Schedule reminders. The daily summary is scheduled for 00:15 in the destination, followed by reminders one hour and 15 minutes before each event. Check Scheduled trips to replace or cancel a schedule.',
    keywords: 'notification alerts texts phone sms itinerary missing schedule',
    link: ['Manage notifications', '/account/notifications'],
  },
  {
    topic: 'trips',
    question: 'Why can’t I continue or search for a trip?',
    answer:
      'Select a departure point and choose a suggested destination or use the country filters. Typed text alone does not select a place. Add dates, party type, a listed stay type and at least two interests. Open Your trip brief to see which fields still need attention.',
    keywords: 'origin leaving from going to location destination filters disabled search button',
    link: ['Open trip filters', '/account/trips?tab=search'],
  },
  {
    topic: 'trips',
    question: 'How do I reuse my travel preferences?',
    answer:
      'In Personal preferences, expand a category under Trip basics or Interests. Select options or type a custom choice and press Add. In Search new trips, use Apply saved trip basics or Apply saved interests. Review the trip brief before searching. Custom requests may need confirmation with the provider.',
    keywords: 'filters categories accommodation transport defaults activities needs',
    link: ['Edit preferences', '/account/preferences'],
  },
  {
    topic: 'trips',
    question: 'What happened to a completed activity or past trip?',
    answer:
      'Current trips shows the first day before departure and the remaining events for the active day during travel. Finished events drop off this view. Open the saved itinerary for the full schedule, or Past trips once the trip has ended.',
    keywords: 'disappeared timeline previous trip missing today',
    link: ['Find past trips', '/account/trips?tab=past'],
  },
  {
    topic: 'payments',
    question: 'Can I pay with my trip wallet?',
    answer:
      'Choose Add a budget in Wallets and review the amount and currency before paying. Once the deposit is confirmed, choose the wallet at checkout when available. You can also use the payment options offered at checkout. Apple Pay and Google Pay depend on device and payment availability.',
    keywords: 'add funds card credit debit top up wallet balance pay',
    link: ['Open Wallets', '/account/wallet'],
  },
  {
    topic: 'payments',
    question: 'Why is a recommended price different at checkout?',
    answer:
      'Check whether the amount is per night, per unit or for the entire party. Compare dates, room count, currency, taxes and fees. Use Check rate or the provider link to verify availability and the final total before paying.',
    keywords: 'nearby accommodation price estimate cost rate hotel',
    link: ['View current searches', '/account/trips?tab=searches'],
  },
  {
    topic: 'esim',
    question: 'Will one eSIM cover several countries?',
    answer:
      'Add each destination and stopover, then enter the full trip duration. Review the covered countries and networks on each plan. A partial match skips some countries. If a country is missing, do not rely on that plan for service there.',
    keywords: 'route roaming travel abroad multiple countries coverage unavailable plans',
    link: ['Compare eSIM coverage', '/account/esim'],
  },
  {
    topic: 'esim',
    question: 'Does my data plan include calls or SMS?',
    answer:
      'Check Cellular voice and SMS in the plan details. Data-only plans support calls, video and messages through internet apps, but do not include regular cellular minutes or texts. Select the voice or SMS filters to look for plans with those allowances.',
    keywords: 'esim phone number texting audio video usage data only',
    link: ['View plans', '/account/esim'],
  },
  {
    topic: 'sharing',
    question: 'How do I invite someone and control their access?',
    answer:
      'Open Friends, add the companion’s name and email and choose the saved trip. Review permissions before inviting them. After they accept, approve their access. Use Revoke access on the invitation to stop sharing. Removing a contact alone does not revoke access.',
    keywords:
      'travel crew invite invitation pending approved rejected companion permissions share funds',
    link: ['Manage companions', '/account/friends'],
  },
  {
    topic: 'account',
    question: 'How do I change my name, photo or phone number?',
    answer:
      'Open Personal information, edit your details and save the changes. Use the country code for your phone number. To receive text reminders, verify the number separately under Notifications.',
    keywords: 'edit profile avatar picture contact',
    link: ['Edit personal information', '/account/profile'],
  },
  {
    topic: 'account',
    question: 'How do I protect my account or sign out elsewhere?',
    answer:
      'If you see activity you don’t recognize, open Account security and sign out of all devices. Sign in on a trusted device, change your password and review your linked accounts. Never send a password, recovery code or sign-in code in a support message.',
    keywords: 'security hacked stolen unauthorized suspicious sessions google apple privacy',
    link: ['Open Account security', '/account/security'],
  },
  {
    topic: 'account',
    question: 'How do I set up device verification?',
    answer:
      'In Account security, start device verification and confirm your identity. Follow your device’s passkey prompt, then keep your recovery code somewhere safe. If you lose the device, use the recovery option at sign-in. Support cannot bypass verification.',
    keywords: 'passkey fingerprint face id windows hello biometrics two factor lost device mfa 2fa',
    link: ['Manage verification', '/account/security'],
  },
  {
    topic: 'account',
    question: 'Where can I switch between light and dark mode?',
    answer:
      'Open Personal preferences → Display preferences and turn Dark theme on or off. The theme is saved to your account. There is no theme switch in the top navigation.',
    keywords: 'appearance dark mode light theme display',
    link: ['Change display preferences', '/account/preferences'],
  },
  {
    topic: 'account',
    question: 'What does clearing local account data remove?',
    answer:
      'Clearing local data removes this account’s planner, search history and saved trips from this browser. It cannot be undone. It does not cancel a booking, scheduled reminder or support request. Manage those separately before clearing data.',
    keywords: 'delete reset privacy browser shared device',
    link: ['Review privacy settings', '/account/privacy'],
  },
];

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\b(?:isn|doesn|won|can|didn|aren|don|couldn)['’]t\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function findGuides(query: string, topic: Topic | 'all') {
  const words = normalize(query)
    .split(' ')
    .filter((word) => !/^(a|an|the|i|my|is|can|do|how|to|why|where|are|for|in|s|t)$/.test(word));
  return guides.filter((guide) => {
    if (topic !== 'all' && guide.topic !== topic) return false;
    const text = normalize(
      [topics[guide.topic], guide.question, guide.answer, guide.keywords].join(' '),
    );
    return words.every((word) => text.includes(word));
  });
}
