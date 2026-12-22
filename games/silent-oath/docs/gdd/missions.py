#!/usr/bin/env python3
"""Main-story mission data for Silent Oath (Game by Cable). Writes 03-missions.md (act tables + totals).
Columns: #, mission, giver, objective, set piece, type, reward, minutes."""
import os
HERE = os.path.dirname(os.path.abspath(__file__))

ACTS = [
 ("I", "Homecoming", "Oct to Dec 1954", [
  ("Off the Boat", "Gino Valli", "Ride from Pier 9 to Little Calabria, then take the wheel and drive home.", "Troopship docks in drizzle; a brass band plays the vets home.", "Tutorial / Drive", "Valli Motors garage (home base)", 14),
  ("Bread and Butter", "Rosa Valli", "Deliver six dawn bakery orders before 7:00; the van runs dry and you refuel.", "First fill-up at a Halo Gasoline full-service pump.", "Delivery / Fuel tutorial", "$40; fuel system", 15),
  ("Protection Money", "Rosa Valli", "Throw three Ferrante collectors out of the bakery and the alley behind it.", "Flour sacks burst into white clouds mid-brawl.", "Melee tutorial", "Muscle tree unlocked", 16),
  ("Uncle Fausto", "Fausto Ricci", "Meet Fausto at the Pier Row social club; drive him to lean on a late debtor.", "Fog-bound bocce court behind the club.", "Drive / Dialogue", "$150; Brancati +10", 14),
  ("Gino's Marker", "Fausto Ricci", "Run numbers slips to six drops to pay off Gino's debt while a beat cop gives chase.", "Rooftop chase over laundry lines, police whistle on your heels.", "Courier / Evade", "$300; Heat tutorial", 18),
  ("Hot Iron", "Tavi Russo", "Pick a garage lock in Bayside Heights, hotwire an Albrecht Regent, deliver it.", "Sprinklers and a barking dog while you hotwire.", "Theft / Stealth", "$350; chop shop unlocked", 17),
  ("Paper Route", "Fausto Ricci", "Tail a Ferrante bookkeeper along the boardwalk and lift his ledger key.", "Pickpocket at the top of the Lanternland Ferris wheel.", "Tail / Pickpocket", "$250; Larceny tree", 15),
  ("The Shooting Gallery", "Fausto Ricci", "Learn firearms in the club basement, then repel a drive-by out front.", "Two sedans strafe the club; first cover fight.", "Gunplay tutorial", "$400; Sorrento .38 revolver", 19),
  ("Rain Check", "Don Aurelio Brancati", "Escort the fishing-fleet payout through a storm to the Don's house.", "Jump the rising Iron Bridge drawbridge in the rain.", "Escort / Chase", "$600; Brancati +15", 20),
  ("Last Call at the Alabaster", "Teddy Silk", "Clear Kilbride Boys out of Club Alabaster without stopping the show.", "Bar brawl while the big band keeps playing; meet Pearl and Vivian.", "Melee / Social", "$500; Club Alabaster hangout", 17),
  ("Whose Garage?", "Gino Valli", "Pull Gino out of the burning Valli Motors and run down the arsonists.", "Fuel drums explode; chase through Garment Mile.", "Rescue / Chase", "Garage rebuild; Ferrante -20", 22),
  ("Kiss the Ring", "Don Aurelio Brancati", "Take back the stolen garage deed from a Ferrante warehouse and present it.", "Shootout among olive-oil crates; Christmas Eve Mass close.", "Assault", "$1,500; associate rank; rackets", 23),
 ]),
 ("II", "Made in Marble", "1955", [
  ("Spring Cleaning", "Fausto Ricci", "Collect envelopes from five rackets; bribe or dodge a desk sergeant.", "Thaw-day collection run across four districts.", "Collection / Open", "$800; rackets menu", 17),
  ("The Wire Room", "Teddy Silk", "Hold a betting wire room during a live race call, then move it before the raid.", "The radio race call is the raid countdown.", "Timed defense", "$900; horse betting", 19),
  ("Night Cargo", "Don Aurelio Brancati", "Sneak aboard a freighter and stop a Kilbride hijack of Brancati cargo.", "Swinging cargo nets and cranes at night.", "Stealth", "$1,000; Brancati +10", 20),
  ("Ledger Girl", "Vivian Hale", "Photograph a Ferrante narcotics transfer at the Southfield rail yard.", "Camera mini-game between moving boxcars.", "Stealth / Photo", "$300 tip; Honor +5", 18),
  ("The Fix Is In", "Fausto Ricci", "A boxer won't throw his fight, so you take his place for three rounds.", "Iron Saint Gym packed to the rafters.", "Boxing", "$1,200; boxing circuit", 19),
  ("Armored", "Tavi Russo", "Plan and run the Duquesne armored-car heist: crew, getaway car, fuel.", "Armored truck tipped across the Marble Row tram tracks.", "Heist", "$6,000 share; heist board", 26),
  ("Whitewalls", "Rocco Corvo", "Beat the Corvo Crew in a pink-slip drag race at the Eastgate strip.", "Night drag under the gasworks flare.", "Race", "Halcyon Comet (if you win)", 15),
  ("Union Dues", "Donna Ottavia Sabatelli", "Steal back union pension ledgers from a Westside Mercantile office.", "Ledge walk 14 floors up in the wind.", "Burglary", "$1,500; Sabatelli +15", 20),
  ("A Rat on Pier 9", "Fausto Ricci", "Find the dockworker talking to the Feds. CHOICE 1: kill him or smuggle him out.", "Foghorn tail ending on a trawler deck.", "Tail / Choice", "Brancati +20 or Honor +15", 18),
  ("Silk Sheets", "Teddy Silk", "Recover cash stolen from Teddy's laundry front and launder it.", "Chase through rooftop laundry lines.", "Chase / Melee", "$1,200; laundering", 18),
  ("The Envelope", "Capt. Walter Duggan", "Pay Duggan, then steal Lt. Kemp's evidence from the precinct.", "Walk the precinct in a borrowed uniform.", "Disguise / Stealth", "Paid Precinct option", 21),
  ("Made", "Don Aurelio Brancati", "Hunt Nunzio Abbate, the man said to have killed your father.", "Fight on the Lanternland coaster track.", "Chase / Boss", "Made Man; $5,000; property buying", 24),
  ("Smoke on the Water", "Fausto Ricci", "Defend the marina from a firebombing and chase the speedboats.", "Speedboat chase under the Iron Bridge.", "Boat chase", "$2,000; boats", 20),
 ]),
 ("III", "The Lodge", "1956", [
  ("Rockabilly Summer", "Teddy Silk", "Muscle Brancati jukeboxes into six diners on Ferrante routes.", "Rock radio arrives; diner brawl to a jukebox hit.", "Racket / Open", "Jukebox route business", 18),
  ("Pink Slips", "Rocco Corvo", "Win Corvo's Bay Loop checkpoint race, then shake the police.", "Night race over the causeway.", "Race / Evade", "$1,000; Corvo +15", 17),
  ("Number Runner", "Donna Ottavia Sabatelli", "Take a Garment Mile numbers bank and hold the counting room.", "Paper slips blizzard during the firefight.", "Defense", "Numbers bank business", 19),
  ("A Dish Served Cold", "Fausto Ricci", "Remove a Ferrante capo at his barber shop, quiet or loud.", "The barber chair; hot towels and a straight razor.", "Assassination", "$3,000", 18),
  ("Glass Houses", "Vivian Hale", "Break into the City Planning archive for the Bayline Expressway plans.", "The map shows the highway through Little Calabria.", "Burglary", "Whitcombe dossier; Honor +5", 20),
  ("Pellham Field", "Tavi Russo", "Steal a cargo plane's fur shipment and outrun the trucks on the runway.", "Truck chase beside a taxiing airliner.", "Vehicle heist", "$4,500", 22),
  ("Guest List", "Don Aurelio Brancati", "Drive the Don upstate to the sit-down; plan a rural fuel stop.", "Autumn country road; the last gas for 20 miles.", "Drive / Dialogue", "Lodge access", 18),
  ("The Lodge", "Don Aurelio Brancati", "Sit at the families' dinner; when state police raid, get the Don out.", "Forty mobsters scatter through woods and cornfields.", "Escape / Stealth", "Story", 28),
  ("Blood on the Marble", "Teddy Silk", "The Don is shot on the church steps; chase the shooter's car.", "Chase through the Feast of Santa Lucella procession.", "Chase", "Family war begins", 20),
  ("Hospital Watch", "Teddy Silk", "Guard the Don at St. Benedetta's during a blackout hit.", "Gunfight by flashlight in the wards.", "Defense", "$2,500", 21),
  ("Whispers", "Pearl Dumont", "Question three suspects (bribe, threaten or charm) about the leak.", "Evidence is planted to point at the Sabatellis.", "Investigation", "Leak dossier", 19),
  ("Fork in the Road", "Teddy Silk / Ottavia", "CHOICE 2: carry out Teddy's hit at a Sabatelli wedding, or warn Ottavia and fake it.", "Wedding at the Bayside Pavilion; the orchestra plays on.", "Choice / Combat", "Path set: Brancati or Sabatelli", 20),
 ]),
 ("IV", "Winter of Knives", "Winter 1956-57", [
  ("Snowfall", "Path boss", "Take three Ferrante territories in your first turf war.", "The first snow over burning storefronts.", "Turf war", "Territory control unlocked", 24),
  ("Hunker Down", "Fausto Ricci", "Stock three safehouses with guns, food and cash under heat.", "Whiteout driving with chains on the tires.", "Logistics / Drive", "3 safehouses", 18),
  ("Cold Iron", "Tavi Russo", "Steal a Brennan box truck; armor it, glass it and plate it.", "Chop-shop build montage.", "Customize / Theft", "Armored truck", 16),
  ("Ice Road", "Rocco Corvo", "Hijack a Ferrante narcotics convoy on the frozen Marigold causeway.", "Trucks sliding on black ice.", "Convoy hijack", "$6,000 (Honor -15), or burn it: Honor +10", 22),
  ("The Knife's Edge", "Pearl Dumont", "Rescue Vivian from a Ferrante cold-storage meatpacking plant.", "Hanging carcasses, freezer doors, frost on the lens.", "Rescue", "Vivian +; Ferrante -", 21),
  ("Fire Sale", "Path boss", "Burn Ferrante's casino barge; path changes the approach.", "Burning barge drifting into the ice.", "Sabotage", "$5,000", 21),
  ("Kemp", "Lt. Harold Kemp", "Get your father's closed murder file from Kemp; escape Duggan's men.", "The file names Fausto as the man who had it closed.", "Investigation / Escape", "Truth about Aldo", 19),
  ("Old Friends", "Fausto Ricci", "Told to kill Kemp, you tail Fausto instead to a meeting with Whitcombe.", "Steam-room meeting at the Marble Row Athletic Club.", "Tail / Stealth", "The twist", 22),
  ("Uncle", "Renzo (self)", "Confront Fausto at home. CHOICE 3: kill him or hide him as a witness.", "Fight through his bodyguards in a snowbound mansion.", "Combat / Choice", "Fausto dead or hidden", 22),
  ("Ferrante's Fall", "Path boss + Corvo", "Storm Don Lucio Ferrante's estate in a blizzard.", "Siege on a frozen estate; Ferrante family ends.", "Assault", "$15,000; Ferrante turf", 28),
  ("Thaw", "Don Aurelio Brancati", "Accept the rank of capo; then the Feds arrest Gino at the garage.", "Spring rain, raid on Valli Motors.", "Cinematic / Evade", "Capo rank; $10,000", 20),
  ("Subpoena", "Agent Marion Thayer", "Get through Thayer's interrogation, then escape the courthouse press.", "Flashbulbs and a 50-reporter scrum.", "Dialogue / Evade", "Act V unlocked", 22),
 ]),
 ("V", "The Hearings", "1957", [
  ("Lights, Cameras", "Vivian Hale", "Slip into the televised Crime Commission hearings at Civic Hall.", "Live TV cameras and the gallery.", "Disguise / Infiltration", "Witness list", 20),
  ("Silent Witness", "Path boss", "Kill or protect a witness (the Pier 9 dockworker, if you spared him).", "Escort across town with three hit teams.", "Escort / Choice", "Respect or Honor", 22),
  ("Bayline", "Harlan J. Whitcombe", "Whitcombe offers a deal; play along inside his demolition company.", "Meeting atop an unfinished overpass.", "Infiltration", "Whitcombe's trust (fake)", 21),
  ("Wrecking Ball", "Rosa Valli", "Defend Little Calabria from a rigged demolition; seize the crane.", "Drive a wrecking crane against bulldozers.", "Defense / Vehicle", "Neighborhood saved (for now)", 23),
  ("The Ledger", "Vivian Hale", "Crack the Westside Mercantile vault for Whitcombe's real ledger.", "Bank vault job during the Founders' Day parade.", "Heist", "The Ledger; $20,000", 30),
  ("Cut the Wire", "Tavi Russo", "Wreck Whitcombe's wiretap room in the telephone exchange.", "Switchboard room of 400 blinking plugs.", "Stealth / Sabotage", "Families stop being tapped", 18),
  ("Turncoat", "Path boss", "Your own side's heir sells out to Whitcombe; chase him over the bridge.", "Storm chase across the Iron Bridge.", "Chase", "Betrayer exposed", 20),
  ("Grayrock", "Agent Marion Thayer", "Break Gino off the Grayrock prison ferry at night.", "Boarding a ferry in a squall.", "Assault / Boat", "Gino free", 24),
  ("Confession", "Father Matteo Ianni", "Make your confession, then hold the church against Duggan's raid.", "Votive candles and stained glass in a firefight.", "Dialogue / Defense", "Honor check", 18),
  ("Duggan's Last Shift", "Lt. Harold Kemp", "Run Captain Duggan down through the precinct and over the roofs.", "Rooftop finish above the Marble Row lights.", "Boss chase", "Duggan arrested or dead", 20),
  ("The Envelope, Please", "Renzo (self)", "CHOICE 4: Testify, Take the Crown, Vanish, or (secret) Publish the Ledger.", "Payphone-to-payphone scramble at midnight.", "Choice hub", "Ending path locked", 24),
 ]),
 ("VI", "The Reckoning", "1958", [
  ("New Faces", "Ending path lead", "Recruit your final crew and set up the last play.", "Montage at the Alabaster, the garage and the church.", "Hub / Recruit", "Crew perks", 20),
  ("Groundbreaking", "Vivian / Corvo", "Wreck Whitcombe's expressway groundbreaking for the cameras.", "Dynamite under the ceremonial ribbon.", "Sabotage", "Public turns on Whitcombe", 24),
  ("Rolling Thunder", "Rocco Corvo", "Run a convoy of your custom cars against Whitcombe's trucks.", "Tanker truck chase on the Bayline ramps.", "Convoy chase", "$8,000", 22),
  ("Ghosts of Pier 9", "Ending path lead", "Win the dock battle against the Kilbride Boys and hired guns.", "Fight across the city's first container crane.", "Combat", "Waterfront secured", 26),
  ("The Seventh Floor", "Ending path lead", "Storm the Westside Mercantile tower floor by floor.", "Elevator shaft climb; boardroom shootout.", "Assault", "Whitcombe flushed out", 28),
  ("Whitcombe Runs", "Renzo (self)", "Catch Whitcombe before his plane leaves Pellham Field.", "Car versus taxiing plane on the runway.", "Chase", "Whitcombe caught", 22),
  ("Rosa's Table", "Rosa Valli", "Family dinner; optional goodbyes around the city.", "Sunday dinner, the whole cast at one table.", "Narrative", "Last calm", 14),
  ("Last Rites", "Ending path lead", "Face your last betrayer in the Vero Stoneworks yard.", "Duel among stacked marble blocks.", "Boss", "The final turn", 28),
  ("The Reckoning", "Ending path lead", "Ending finale: courthouse, coronation, train or printing press.", "Four different finales, one per ending.", "Finale", "Ending", 32),
  ("Credits on the Radio", "Radio DJs", "Drive across the city while the radio recaps your story.", "Interactive credits drive at dawn.", "Drive / Epilogue", "Epilogue unlocked", 24),
 ]),
]

def esc(s):
    return s.replace("|", "/")

out = []
n = 0
grand = 0
summary = []
for roman, name, when, ms in ACTS:
    mins = sum(m[6] for m in ms)
    grand += mins
    out.append(f"## Act {roman}: {name} ({when})\n")
    out.append(f"{len(ms)} missions, {mins} minutes ({mins/60:.2f} hours).\n")
    out.append("| # | Mission | Giver | Objective | Set piece | Type | Reward | Min |")
    out.append("|--|------------|----------|------------------------------|---------------------|---------|-------------|--|")
    for m in ms:
        n += 1
        out.append(f"| {n} | **{esc(m[0])}** | {esc(m[1])} | {esc(m[2])} | {esc(m[3])} | {esc(m[4])} | {esc(m[5])} | {m[6]} |")
    out.append("")
    summary.append((roman, name, when, len(ms), mins))

tot = ["## Main story totals\n",
       "| Act | Name | Period | Missions | Minutes | Hours |",
       "|-----|------|--------|---------:|--------:|------:|"]
for r, nm, w, c, m in summary:
    tot.append(f"| {r} | {nm} | {w} | {c} | {m} | {m/60:.2f} |")
tot.append(f"| **Total** | | | **{n}** | **{grand}** | **{grand/60:.1f}** |")
tot.append("")
open(os.path.join(HERE, "03-missions.md"), "w").write("\n".join(out) + "\n" + "\n".join(tot) + "\n")
print(n, grand, grand/60, [s[3] for s in summary], [s[4] for s in summary])
