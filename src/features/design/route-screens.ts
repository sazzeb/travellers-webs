// Original Figma entry frames extracted from the supplied archive.
export const routeScreens: Record<string, string> = {
  '/': '7:996',
  '/search': '61:58378',
  '/guides': '94:297',
  '/events': '72:13',
  '/esim': '81:7',
  '/auth': '61:108208',
  '/account': '103:38',
  '/saved': '103:37',
  '/account/wallet': '146:1',
  '/account/bills': '146:19',
  '/account/spending': '146:31',
  '/account/goals': '146:47',
  '/account/check-ins': '146:59',
  '/account/advisors': '146:75',
  '/account/profile': '146:85',
  '/account/weekend': '146:99',
  '/account/friends': '146:108',
  '/account/plans': '146:124',
  '/account/book': '146:149',
  '/account/saved': '146:169',
};
export const routeOverlays: Record<string, string> = {
  '/trips': '61:110814',
  '/planner': '61:110841',
  '/stays': '61:110128',
};

// Paired source frames for route entries, detail overlays and embedded search
// steps. Keep the light ID as the stable key for saved drafts and deep links.
const framePairs = [
  ['7:996', '7:3221'],
  ['72:13', '72:19'],
  ['94:297', '94:445'],
  ['72:1', '72:7'],
  ['94:1', '94:149'],
  ['81:7', '81:10'],
  ['103:37', '103:68'],
  ['61:110814', '61:110958'],
  ['61:110841', '61:110985'],
  ['61:110128', '61:110502'],
  ['61:107998', '61:108091'],
  ['61:108013', '61:108106'],
  ['61:108028', '61:108121'],
  ['94:320', '94:468'],
  ['94:367', '94:515'],
  ['94:425', '94:573'],
  ['72:165', '72:223'],
  ['61:108230', '61:108562'],
  ['61:108256', '61:108588'],
  ['72:191', '72:249'],
  ['61:108360', '61:108692'],
  ['61:108334', '61:108666'],
  ['61:109920', '61:110294'],
  ['61:109946', '61:110320'],
  ['61:109972', '61:110346'],
  ['61:109998', '61:110372'],
  ['61:110024', '61:110398'],
  ['61:110076', '61:110450'],
  ['61:110102', '61:110476'],
  ['61:58378', '61:78122'],
  ['61:58510', '61:78254'],
  ['61:58619', '61:78363'],
  ['61:58957', '61:78701'],
  ['61:59236', '61:78980'],
];

export function themedFrame(id: string, dark?: boolean): string {
  if (dark === undefined) return id;
  const pair = framePairs.find((ids) => ids.includes(id));
  return pair ? pair[dark ? 1 : 0] : id;
}
