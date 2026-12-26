import * as THREE from 'three';
import type { Game } from './game';
import type { Room } from './interiors';
import { SPECS, PAINTS, type CarType } from './carModel';

// Shop and venue menus. Prices are 1954 dollars (a diner lunch was about 65 cents).

export interface Item { id: string; name: string; price: number; desc: string }
export const ITEMS: Record<string, Item> = {
  bandage: { id: 'bandage', name: 'Bandages & iodine', price: 1.0, desc: 'Use from the pause menu: +35 health' },
  jerrycan: { id: 'jerrycan', name: 'Jerry can (2 gal)', price: 2.0, desc: 'Pour into a car anywhere: +2 gallons' },
  cigarettes: { id: 'cigarettes', name: 'Pack of smokes', price: 0.25, desc: 'Calms the nerves: stamina refills faster for a while' },
  flashlight: { id: 'flashlight', name: 'Flashlight', price: 1.5, desc: 'Handy at night (and for burglaries later)' },
  shovel: { id: 'shovel', name: 'Snow shovel', price: 3.0, desc: 'Dig a car out of a snowbank' },
  knuckles: { id: 'knuckles', name: 'Brass knuckles', price: 8, desc: 'Punches hit 55% harder' },
  knife: { id: 'knife', name: 'Italian stiletto switchblade', price: 14, desc: 'Fast lethal blade. Sneak close for swift silent slashes.' },
  bat: { id: 'bat', name: 'Louisville-style bat', price: 5, desc: 'Melee weapon: heavy swings & knockback' },
  revolver: { id: 'revolver', name: '.38 revolver', price: 45, desc: 'Six shots. Aim with right click, fire with left click.' },
  ammo: { id: 'ammo', name: 'Box of .38 rounds (24)', price: 2, desc: 'Ammunition for the .38 revolver' },
  shotgun: { id: 'shotgun', name: '12-gauge pump shotgun', price: 85, desc: 'Heavy spread. Devastating up close.' },
  shells: { id: 'shells', name: 'Box of 12-gauge shells (12)', price: 3, desc: 'Ammunition for the pump shotgun' },
  tommy: { id: 'tommy', name: 'M1928 submachine gun', price: 180, desc: '50-round drum. Hold fire for full-auto bursts.' },
  smgAmmo: { id: 'smgAmmo', name: 'Drum of .45 ACP (50)', price: 5, desc: 'Ammunition for the M1928' },
  chloroform: { id: 'chloroform', name: 'Chloroform rag & vial (×3)', price: 22, desc: 'Silent close-range knockout. No gunfire, no heat if unseen.' },
  molotov: { id: 'molotov', name: 'Molotov cocktail (×2)', price: 18, desc: 'Aim & throw to shatter spreading fire across streets or cars.' },
  tonic: { id: 'tonic', name: 'Alley tonic', price: 15, desc: 'Temporary grit & stamina surge (60 s)' },
};

type Opt = { label: string; disabled?: boolean; act: () => void };

export function openVenue(g: Game, kind: string, room: Room | null) {
  const money = (n: number) => `$${n.toFixed(2)}`;
  const can = (p: number) => g.cash >= p - 1e-6;
  const pay = (p: number) => { g.cash = Math.max(0, Math.round((g.cash - p) * 100) / 100); g.audio.cash(); };
  const eat = (name: string, price: number, heal: number, stamina = 0): Opt => ({ label: `${name} — ${money(price)}${heal ? ` (+${heal} health)` : ''}`, disabled: !can(price), act: () => { pay(price); g.player.health = Math.min(g.player.maxHealth, g.player.health + heal); g.player.stamina = Math.min(100, g.player.stamina + stamina); g.hud.showToast(`${name}. ${heal >= 60 ? 'You feel like a new man.' : 'Hits the spot.'}`, 2); g.reopenVenue(); } });
  const buy = (id: string, max = 9): Opt => { const it = ITEMS[id]; const have = g.inv[id] || 0; return { label: `${it.name} — ${money(it.price)}${have ? ` · have ${have}` : ''}`, disabled: !can(it.price) || have >= max, act: () => { pay(it.price); g.inv[id] = have + 1; g.hud.showToast(`${it.name}: ${it.desc}`, 3); g.reopenVenue(); } }; };
  const buyQty = (id: string, qty: number, max = 12): Opt => { const it = ITEMS[id]; const have = g.inv[id] || 0; return { label: `${it.name} — ${money(it.price)}${have ? ` · have ${have}` : ''}`, disabled: !can(it.price) || have >= max, act: () => { pay(it.price); g.inv[id] = Math.min(max, have + qty); g.hud.showToast(`${it.name}: ${it.desc}`, 3.2); g.reopenVenue(); } }; };
  const say = (who: string, lines: string[]) => g.hud.say(who, lines[Math.floor(Math.random() * lines.length)]);
  const name = room?.spec.name || kind;
  g.lastVenue = { kind, room };
  const hasGun = !!(g.inv.revolver || g.inv.shotgun || g.inv.tommy);
  const robOpt = (shopId: string, label = 'Hold up cash register'): Opt[] => {
    if (!hasGun) return [];
    const cd = g.hustles ? g.hustles.robCooldown(shopId) : 0;
    return [{
      label: cd > 0 ? `${label} (register empty · ${Math.ceil(cd)}s)` : `${label} (2★ heat)`,
      disabled: cd > 0,
      act: () => { g.closeShop(); g.hustles?.robShop(shopId, name); },
    }];
  };
  switch (kind) {
    case 'bakery':
      say('Concetta', ['Fresh out of the oven, Renzo. Your sister\'s recipe.', 'Take two, you look thin.', 'The sfogliatelle sell out by ten.']);
      return g.openShop(name, 'Bread from four in the morning. Cash only.', [eat('Loaf of bread', 0.15, 12), eat('Cannoli', 0.25, 15, 30), eat('Sfogliatella', 0.2, 12, 20), eat('Espresso', 0.1, 0, 100), ...robOpt(room?.spec.id || 'bakery')]);
    case 'diner':
      say('Lou', ['What\'ll it be, pal?', 'Blue plate special\'s meatloaf. Same as yesterday.', 'Coffee\'s fresh. Ish.']);
      return g.openShop(name, 'Counter service, all day and half the night.', [eat('Blue plate special', 0.65, 100, 100), eat('Coffee & pie', 0.3, 30, 60), eat('Chocolate malted', 0.25, 20, 40), eat('Ham & eggs', 0.45, 60, 30), ...robOpt(room?.spec.id || 'diner')]);
    case 'driveIn':
      say('Carhop', ['Welcome to the Starlite! Burgers are a quarter.', 'You want fries with that, honey?']);
      return g.openShop(name, 'Burgers, dogs and floats. Eating restores health.', [eat('Starlite burger & fries', 0.45, 45, 20), eat('Hot dog', 0.2, 20), eat('Root beer float', 0.2, 10, 60), eat('Double cheeseburger', 0.6, 70, 20), ...robOpt(room?.spec.id || 'driveIn')]);
    case 'gasShop':
      return g.openShop(name, 'Halo Gasoline. Road map on the counter, everything else costs cash.', [buy('jerrycan', 3), eat('Coffee to go', 0.1, 0, 100), eat('Candy bar', 0.05, 5, 20), buy('cigarettes', 5), { label: 'Road map of Porto Vero', act: () => { g.openMap(); } }, ...robOpt(room?.spec.id || 'gasShop')]);
    case 'general':
      say('Signor Greco', ['Greco\'s has everything. If we don\'t, you don\'t need it.', 'Snow shovels are on special — the radio says a storm is coming.']);
      return g.openShop(name, 'Groceries, hardware and sundries.', [buy('bandage', 5), buy('jerrycan', 3), buy('cigarettes', 5), buy('flashlight', 1), buy('shovel', 1), eat('Apple', 0.05, 6), eat('Salami sandwich', 0.3, 35), ...robOpt(room?.spec.id || 'general')]);
    case 'gunshop': {
      say('Rizzo', ['Sporting goods. For sport. Anything quieter or hotter? Ask Nino in the alley behind Club Corallo.', 'Keep it out of sight and we never met.']);
      return g.openShop(name, 'Rizzo Sporting Goods — front counter hardware. (Alley contact Nino handles quiet chemicals & fire bottles.)', [
        buy('knuckles', 1), buy('knife', 1), buy('bat', 1), buy('revolver', 1), buy('ammo', 10), buy('shotgun', 1), buy('shells', 10), buy('smgAmmo', 10), ...robOpt(room?.spec.id || 'gunshop'),
      ]);
    }
    case 'smuggler': {
      say('Nino', ['No serials, no paperwork. Straight off the freighter from Napoli.', 'Keep the rags corked tight, Renzo. Breathe it yourself and you miss supper.']);
      return g.openShop(name || 'Nino · Back-Alley Smuggler', 'Alley behind Club Corallo. Quiet work, heavy drums, and glass fire.', [
        buy('knife', 1),
        buy('tommy', 1),
        buy('smgAmmo', 10),
        buyQty('chloroform', 3, 9),
        buyQty('molotov', 2, 8),
        buy('tonic', 4),
      ]);
    }
    case 'barber': {
      say('Totò', ['Sit, sit. A man is judged by his neck.', 'Short back and sides? Or you want to look like a movie star?']);
      const styles: [string, number, number][] = [
        ['Slick and black', 0x141210, 0.5],
        ['Chestnut side part', 0x4a2c18, 0.5],
        ['Silver fox', 0x9a9a96, 0.75],
        ['Sandy crew cut', 0x8a6a3a, 0.5],
        ['Mahogany pompadour', 0x5e2818, 0.65],
        ['Ash blond', 0xc2b294, 0.65],
      ];
      return g.openShop(name, 'Shave and a haircut, two bits.', [
        ...styles.map(([n, c, p]) => ({ label: `${n} — ${money(p)}${g.hair === c ? ' (current)' : ''}`, disabled: !can(p) || g.hair === c, act: () => { pay(p); g.setHair(c); g.hud.showToast(`${n}. Totò hands you a mirror.`, 2.5); g.reopenVenue(); } })),
        { label: `Hot towel shave — ${money(0.25)} (+10 health)`, disabled: !can(0.25), act: () => { pay(0.25); g.player.health = Math.min(100, g.player.health + 10); g.hud.showToast('Smooth as a baby\'s cheek', 2); } },
        ...robOpt(room?.spec.id || 'barber'),
      ]);
    }
    case 'clothing': return g.openTailorMenu('bellini');
    case 'garment': return g.openTailorMenu('garment');
    case 'club': {
      say('Bartender', ['Corallo\'s pours honest. Mostly.', 'Need heavy toys? Nino sets up in the back alley after dark—or whenever the dock whistle blows.']);
      return g.openShop(name, 'Club Corallo. Members and friends of members.', [
        eat('Rye, neat', 0.35, 5, 0), eat('Negroni', 0.5, 5, 0),
        { label: 'Private lounge (17+ · morale & full health) — $10', disabled: !can(10), act: () => { pay(10); g.closeShop(); g.fadeSkip(1, 'An hour upstairs away from the rain and the rackets. You come back down steady.', () => { g.player.health = g.player.maxHealth; g.player.stamina = 100; g.hud.showToast('Health & stamina restored', 2.2); }); } },
        { label: 'Sit in on a hand of scopa — bet $5', disabled: !can(5), act: () => { const win = Math.random() < 0.46; pay(5); if (win) { g.cash += 10; g.hud.showToast('You take the pot: +$10', 2.5); } else g.hud.showToast('The house smiles. You lose $5', 2.5); g.reopenVenue(); } },
        { label: 'Play for real money — bet $25', disabled: !can(25), act: () => { const win = Math.random() < 0.44; pay(25); if (win) { g.cash += 50; g.hud.showToast('Big hand! +$50', 2.5); } else g.hud.showToast('Busted. -$25', 2.5); g.reopenVenue(); } },
        { label: 'Side jobs & Corvo\'s street race…', act: () => { g.hustles?.openMenu(); } },
        ...robOpt(room?.spec.id || 'club'),
      ]);
    }
    case 'cinema':
      return g.openShop(name, 'Tonight: "The Harbor Never Sleeps" (1954). Shows every two hours.', [{ label: `Ticket — ${money(0.35)} (watch: 2 hours pass, heat cools off)`, disabled: !can(0.35), act: () => { pay(0.35); g.closeShop(); g.fadeSkip(2, 'Two hours of newsreels, cartoons and a picture about a harbor that never sleeps.', () => { g.clearHeat(''); g.player.stamina = 100; }); } }, eat('Popcorn', 0.1, 5, 10)]);
    case 'church':
      return g.openShop(name, 'Santa Lucella. Father Amato is in the confessional.', [
        { label: `Light a candle — donate ${money(1)}`, disabled: !can(1), act: () => { pay(1); g.player.health = Math.min(100, g.player.health + 25); g.hud.showToast('You feel lighter (+25 health)', 2.5); } },
        { label: g.stars > 0 ? 'Ask Father Amato to hide you (clears the heat)' : 'Make confession', act: () => { if (g.stars > 0) g.clearHeat('Father Amato hides you in the sacristy'); else g.hud.say('Father Amato', 'Go in peace, Renzo. And maybe go to Mass once in a while.'); g.closeShop(); } },
      ]);
    case 'precinct': {
      say('Sgt. Halloran', ['Something I can do for you, citizen?', 'You again. Wipe your feet.', 'If you\'re here to confess, the line forms behind nobody.']);
      const fine = Math.max(10, g.stars * 25);
      return g.openShop(name, 'The 12th Precinct. Busted? You walk out of here.', [
        { label: g.stars > 0 ? `Pay your fines and walk out clean — ${money(fine)} (clears the heat)` : 'Ask about the neighbourhood', disabled: g.stars > 0 && !can(fine), act: () => { if (g.stars > 0) { pay(fine); g.clearHeat('The sergeant tears up the report'); g.closeShop(); } else g.hud.say('Sgt. Halloran', 'Quiet week. Which makes me nervous.'); } },
      ]);
    }
    case 'dealer': return dealerMenu(g, name);
    case 'trattoria':
      say('Marco', ['Fresh clams from the marina, Renzo. Sit by the window.', 'Chef made the osso buco special tonight.']);
      return g.openShop(name, 'Fine Porto Vero dining overlooking East Wharf Ave.', [
        eat('Osso buco & Chianti', 2.4, 100, 100),
        eat('Spaghetti alle vongole', 1.5, 80, 65),
        eat('Tiramisu & espresso', 0.8, 35, 100),
        eat('Bruschetta appetizer', 0.55, 22, 20),
        ...robOpt(room?.spec.id || 'trattoria'),
      ]);
    case 'tavern':
      say('Liam', ['Draft is cold, stew is hot. Keep the fists in your pockets tonight.', 'Heard the Blue Note got a new trumpet man.']);
      return g.openShop(name, "O'Malley's Tavern — West Garment Mile.", [
        eat('Pint of dark stout', 0.25, 15, 20),
        eat('Irish beef stew', 0.75, 70, 50),
        eat('Whiskey shot', 0.35, 10, 40),
        { label: 'Friendly dice roll — bet $10', disabled: !can(10), act: () => { const w = Math.random() < 0.48; pay(10); if (w) { g.cash += 20; g.hud.showToast('Seven! You win $20', 2.2); } else g.hud.showToast('House rolls higher. -$10', 2.0); g.reopenVenue(); } },
        ...robOpt(room?.spec.id || 'tavern'),
      ]);
    case 'jazzbar':
      say('Slick', ['Smooth notes till three in the morning, friend. Mind the brass section.', 'Want to sit in on the back-room table?']);
      return g.openShop(name, 'The Blue Note Jazz Bar — Garment Mile nights.', [
        eat('Manhattan cocktail', 0.65, 20, 40),
        eat('Gin fizz', 0.55, 15, 60),
        { label: 'High-stakes craps — bet $40', disabled: !can(40), act: () => { const w = Math.random() < 0.45; pay(40); if (w) { g.cash += 85; g.hud.showToast('Hot dice! +$85', 2.6); } else g.hud.showToast('Crapped out. -$40', 2.4); g.reopenVenue(); } },
        { label: 'Side jobs & Harbor gigs…', act: () => { g.hustles?.openMenu(); } },
        ...robOpt(room?.spec.id || 'jazzbar'),
      ]);
    case 'pawn':
      say('Sal', ['Cash for watches, heirlooms, quiet goods. Don\'t tell me where you found it.', 'Looking for a stiletto, crowbar, or tonic?']);
      return g.openShop(name, 'Civic Pawn & Fence — discreet trades since 1938.', [
        buy('knuckles', 1), buy('knife', 1), buy('bat', 1), buyQty('molotov', 2, 8), buy('tonic', 4), buy('flashlight', 1),
        { label: 'Fence found pocket watch — +$35', act: () => { g.cash += 35; g.audio.cash(); g.hud.showToast('Sold watch for $35 — no receipt.', 2.2); g.closeShop(); } },
        { label: 'Side jobs & Harbor gigs…', act: () => { g.hustles?.openMenu(); } },
        ...robOpt(room?.spec.id || 'pawn'),
      ]);
    case 'gym':
      say('Coach Bruno', ['Hands up, chin tucked! Think you can last three rounds for a hundred bucks?']);
      return g.openShop(name, 'Iron Saint Boxing Gym — spar, train, or fight for the purse.', [
        { label: 'Enter 3-round prizefight — $100 purse', act: () => { g.closeShop(); g.hustles?.openMenu('gym'); } },
        { label: 'Speed bag & conditioning — $2 (full health & stamina)', disabled: !can(2), act: () => { pay(2); g.player.health = g.player.maxHealth; g.player.stamina = 100; g.hud.showToast('Feeling sharp and fast!', 2.2); g.closeShop(); } },
      ]);
    case 'marina':
      say('Capt. Enzo', ['Runabouts are gassed, trawler\'s ready. Bay\'s calm out by Harbor Island.']);
      return g.openShop(name, 'Harbor Bait & Charter — boats, fishing & island runs.', [
        { label: 'Take Harbor Fishing Charter — up to $110', act: () => { g.closeShop(); g.hustles?.openMenu('fishing'); } },
        buy('jerrycan', 3), buy('bandage', 5),
        eat('Clam chowder cup', 0.35, 35, 40),
      ]);
    case 'kiosk':
      return g.openShop(name, 'Quick curb stop — cash on the counter.', [
        eat('Hot espresso', 0.10, 8, 100),
        eat('Street hot dog', 0.20, 28, 30),
        { label: 'Porto Vero Chronicle (news) — $0.05', disabled: !can(0.05), act: () => { pay(0.05); g.hud.say('Headline', 'East Wharf construction crew brings in Ironhorse bulldozers; Line 1 streetcars roll past Civic Hall; police investigate fender-benders near Halo Gasoline.'); g.closeShop(); } },
      ]);
    default:
      return;
  }
}

/** New-car showroom with haggling. */
function dealerMenu(g: Game, name: string) {
  const stock: CarType[] = ['piccola', 'pippa', 'regent', 'homestead', 'hauler', 'ondine', 'belle', 'seabreeze', 'spyder', 'grandeur'];
  const hag = g.haggle;
  const price = (t: CarType) => Math.round(SPECS[t].price * (hag[t] ?? 1));
  g.openShop(name, `Moretti Motor Sales. "Every car a bargain, every bargain a car." Cash ${'$' + Math.floor(g.cash)}.`, [
    ...stock.map((t) => ({ label: `${SPECS[t].name} (${SPECS[t].cls}) — $${price(t)}${hag[t] && hag[t] < 1 ? ' (haggled)' : ''}`, disabled: g.cash < price(t), act: () => g.buyCar(t, price(t), 'dealer') })),
    { label: 'Haggle on a car…', act: () => g.openShop('Haggle', 'Pick a car. Moretti will meet you somewhere — or show you the door.', stock.map((t) => ({ label: `${SPECS[t].name}: offer 10% under $${price(t)}`, disabled: (g.haggleTries[t] ?? 0) >= 2, act: () => {
      const tries = (g.haggleTries[t] = (g.haggleTries[t] ?? 0) + 1);
      const ok = Math.random() < (tries === 1 ? 0.6 : 0.35);
      if (ok) { hag[t] = (hag[t] ?? 1) * 0.9; g.hud.say('Moretti', `You're killing me. Fine — $${price(t)}, and you never heard it from me.`); }
      else g.hud.say('Moretti', tries >= 2 ? 'That\'s my final price. Take it or walk.' : 'Ha! My kids gotta eat too. Try again.');
      dealerMenu(g, name);
    } }))) },
  ]);
}

/** Buy-here-pay-here junk lot: cheap beaters in rough condition. */
export function junkLotMenu(g: Game) {
  const lot: { t: CarType; cond: number; price: number }[] = g.junkStock;
  g.openShop('Tavi\'s Buy-Here Pay-Here', 'Runs good. Mostly. No refunds, no questions, no warranty.', [
    ...lot.map((c, i) => ({ label: `${SPECS[c.t].name} · ${c.cond}% condition — $${c.price}`, disabled: g.cash < c.price, act: () => { lot.splice(i, 1); g.buyCar(c.t, c.price, 'junk', c.cond); } })),
    ...(lot.length ? [] : [{ label: 'Lot\'s empty. Come back tomorrow.', disabled: true, act: () => {} }]),
  ]);
}

export function paintName(hex: number) { return PAINTS.find((p) => p.hex === hex)?.name || 'Custom'; }
export const _v = THREE; // keep three tree-shaken imports stable for types
