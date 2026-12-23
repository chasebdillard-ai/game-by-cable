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
  knuckles: { id: 'knuckles', name: 'Brass knuckles', price: 8, desc: 'Punches hit 50% harder' },
  bat: { id: 'bat', name: 'Louisville-style bat', price: 5, desc: 'Melee weapon: heavy swings' },
  revolver: { id: 'revolver', name: '.38 revolver', price: 45, desc: 'Six shots. Aim with block, fire with punch.' },
  ammo: { id: 'ammo', name: 'Box of .38 rounds (24)', price: 2, desc: 'Ammunition for the revolver' },
};

type Opt = { label: string; disabled?: boolean; act: () => void };

export function openVenue(g: Game, kind: string, room: Room | null) {
  const money = (n: number) => `$${n.toFixed(2)}`;
  const can = (p: number) => g.cash >= p - 1e-6;
  const pay = (p: number) => { g.cash = Math.max(0, Math.round((g.cash - p) * 100) / 100); g.audio.cash(); };
  const eat = (name: string, price: number, heal: number, stamina = 0): Opt => ({ label: `${name} — ${money(price)}${heal ? ` (+${heal} health)` : ''}`, disabled: !can(price), act: () => { pay(price); g.player.health = Math.min(g.player.maxHealth, g.player.health + heal); g.player.stamina = Math.min(100, g.player.stamina + stamina); g.hud.showToast(`${name}. ${heal >= 60 ? 'You feel like a new man.' : 'Hits the spot.'}`, 2); g.reopenVenue(); } });
  const buy = (id: string, max = 9): Opt => { const it = ITEMS[id]; const have = g.inv[id] || 0; return { label: `${it.name} — ${money(it.price)}${have ? ` · have ${have}` : ''}`, disabled: !can(it.price) || have >= max, act: () => { pay(it.price); g.inv[id] = have + 1; g.hud.showToast(`${it.name}: ${it.desc}`, 3); g.reopenVenue(); } }; };
  const say = (who: string, lines: string[]) => g.hud.say(who, lines[Math.floor(Math.random() * lines.length)]);
  const name = room?.spec.name || kind;
  g.lastVenue = { kind, room };
  switch (kind) {
    case 'bakery':
      say('Concetta', ['Fresh out of the oven, Renzo. Your sister\'s recipe.', 'Take two, you look thin.', 'The sfogliatelle sell out by ten.']);
      return g.openShop(name, 'Bread from four in the morning. Cash only.', [eat('Loaf of bread', 0.15, 12), eat('Cannoli', 0.25, 15, 30), eat('Sfogliatella', 0.2, 12, 20), eat('Espresso', 0.1, 0, 100)]);
    case 'diner':
      say('Lou', ['What\'ll it be, pal?', 'Blue plate special\'s meatloaf. Same as yesterday.', 'Coffee\'s fresh. Ish.']);
      return g.openShop(name, 'Counter service, all day and half the night.', [eat('Blue plate special', 0.65, 100, 100), eat('Coffee & pie', 0.3, 30, 60), eat('Chocolate malted', 0.25, 20, 40), eat('Ham & eggs', 0.45, 60, 30)]);
    case 'driveIn':
      say('Carhop', ['Welcome to the Starlite! Burgers are a quarter.', 'You want fries with that, honey?']);
      return g.openShop(name, 'Burgers, dogs and floats. Eating restores health.', [eat('Starlite burger & fries', 0.45, 45, 20), eat('Hot dog', 0.2, 20), eat('Root beer float', 0.2, 10, 60), eat('Double cheeseburger', 0.6, 70, 20)]);
    case 'gasShop':
      return g.openShop(name, 'Halo Gasoline. Maps are free, everything else isn\'t.', [buy('jerrycan', 3), eat('Coffee to go', 0.1, 0, 100), eat('Candy bar', 0.05, 5, 20), buy('cigarettes', 5), { label: 'Free road map of Porto Vero', act: () => { g.openMap(); } }]);
    case 'general':
      say('Signor Greco', ['Greco\'s has everything. If we don\'t, you don\'t need it.', 'Snow shovels are on special — the radio says a storm is coming.']);
      return g.openShop(name, 'Groceries, hardware and sundries.', [buy('bandage', 5), buy('jerrycan', 3), buy('cigarettes', 5), buy('flashlight', 1), buy('shovel', 1), eat('Apple', 0.05, 6), eat('Salami sandwich', 0.3, 35)]);
    case 'gunshop': {
      say('Rizzo', ['Sporting goods. For sport.', 'Keep it out of sight and we never met.']);
      return g.openShop(name, 'Rizzo Sporting Goods. "For hunting and self-defense."', [buy('knuckles', 1), buy('bat', 1), buy('revolver', 1), buy('ammo', 10)]);
    }
    case 'barber': {
      say('Totò', ['Sit, sit. A man is judged by his neck.', 'Short back and sides? Or you want to look like a movie star?']);
      const styles: [string, number, number][] = [['Slick and black', 0x141210, 0.5], ['Chestnut side part', 0x4a2c18, 0.5], ['Silver fox', 0x9a9a96, 0.75], ['Sandy crew cut', 0x8a6a3a, 0.5]];
      return g.openShop(name, 'Shave and a haircut, two bits.', [
        ...styles.map(([n, c, p]) => ({ label: `${n} — ${money(p)}${g.hair === c ? ' (current)' : ''}`, disabled: !can(p) || g.hair === c, act: () => { pay(p); g.setHair(c); g.hud.showToast(`${n}. Totò hands you a mirror.`, 2.5); g.reopenVenue(); } })),
        { label: `Hot towel shave — ${money(0.25)} (+10 health)`, disabled: !can(0.25), act: () => { pay(0.25); g.player.health = Math.min(100, g.player.health + 10); g.hud.showToast('Smooth as a baby\'s cheek', 2); } },
      ]);
    }
    case 'clothing': return g.openTailorMenu();
    case 'club': {
      say('Bartender', ['Corallo\'s pours honest. Mostly.', 'There\'s a game in the back if your wallet\'s feeling brave.']);
      return g.openShop(name, 'Club Corallo. Members and friends of members.', [
        eat('Rye, neat', 0.35, 5, 0), eat('Negroni', 0.5, 5, 0),
        { label: 'Sit in on a hand of scopa — bet $5', disabled: !can(5), act: () => { const win = Math.random() < 0.46; pay(5); if (win) { g.cash += 10; g.hud.showToast('You take the pot: +$10', 2.5); } else g.hud.showToast('The house smiles. You lose $5', 2.5); g.reopenVenue(); } },
        { label: 'Play for real money — bet $25', disabled: !can(25), act: () => { const win = Math.random() < 0.44; pay(25); if (win) { g.cash += 50; g.hud.showToast('Big hand! +$50', 2.5); } else g.hud.showToast('Busted. -$25', 2.5); g.reopenVenue(); } },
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
