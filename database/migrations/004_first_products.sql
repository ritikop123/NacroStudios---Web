-- The six products the site was designed with. They are made up: replace or delete them in the admin dashboard before launch.

insert into products (category_id, slug, name, summary, points, works, image, image_alt, price_cents, facts, blocks, server_limit, status, position) values (
  'plugins', 'crates', 'Crates', 'Players open chests with keys and win rewards.',
  array['Keys to give out or sell', 'Your own rewards and chances', 'An opening animation', 'See the prizes before opening'],
  'Paper 1.20 to 1.21', '{ "src": "/pictures/products-crates.webp", "width": 1200, "height": 1080 }', 'An open treasure chest full of gold and gems, with a golden key in front', 999,
  '[ [ "Version", "1.0" ], [ "Licence", "One server" ], [ "Also needs", "Nothing else" ] ]',
  '[ { "type": "heading", "text": "What it does" },
    { "type": "text", "text": "Crates adds treasure chests to your spawn. Players earn or buy a key, use it on a chest and win one of the prizes you picked." },
    { "type": "text", "text": "It gives players a reason to vote, log in every day and come back for the next key." },
    { "type": "picture", "image": { "src": "/pictures/products-crates-close.webp", "width": 1600, "height": 900 }, "alt": "A close view into an open chest filled with gold and three gems", "caption": "Every crate has its own prizes, name and look." },
    { "type": "heading", "text": "Watch it work" },
    { "type": "video", "title": "Opening a crate, from key to prize" },
    { "type": "heading", "text": "How players use it" },
    { "type": "steps", "items": [ "They get a key from voting, a rank, an event or your store.", "They left-click a crate to see every prize and its chance.", "They right-click with the key, and the crate opens and picks a prize.", "The prize goes to their inventory, and rare ones are announced in chat." ] },
    { "type": "heading", "text": "Commands" },
    { "type": "table", "head": [ "Command", "What it does" ], "rows": [ [ "/crate create <name>", "Makes a new crate from the chest you look at" ], [ "/crate edit <name>", "Opens the menu for its prizes and chances" ], [ "/crate key <player> <name>", "Gives a player one key" ], [ "/crate keyall <name>", "Gives everyone online a key" ] ] },
    { "type": "heading", "text": "Settings" },
    { "type": "text", "text": "You can do everything in the menu, or edit the file and reload it without a restart." },
    { "type": "code", "name": "crates.yml", "text": "vote:\n  name: \"Vote Crate\"\n  animation: spin\n  announce-below: 5   # percent\n  prizes:\n    diamonds:\n      item: DIAMOND\n      amount: 8\n      chance: 20" } ]',
  1, 'published', 0
);

insert into products (category_id, slug, name, summary, points, works, image, image_alt, price_cents, facts, blocks, server_limit, status, position) values (
  'plugins', 'claims', 'Land claims', 'Players protect what they build from everyone else.',
  array['Claim land in a few clicks', 'Share a claim with friends', 'Limits for each rank', 'Visible borders around a claim'],
  'Paper 1.20 to 1.21', '{ "src": "/pictures/products-claims.webp", "width": 1200, "height": 1080 }', 'A small fenced home on a grass block, with a flag flying beside it', 799,
  '[ [ "Version", "1.0" ], [ "Licence", "One server" ], [ "Also needs", "Nothing else" ] ]',
  '[ { "type": "heading", "text": "What it does" },
    { "type": "text", "text": "Players mark the land they live on, and nobody else can break, build or open chests there. You spend less time on griefing reports." },
    { "type": "picture", "image": { "src": "/pictures/products-claims-close.webp", "width": 1600, "height": 900 }, "alt": "A small home inside a fence, with a flag flying over it", "caption": "Inside the border, only the owner and their friends can build." },
    { "type": "heading", "text": "How players claim land" },
    { "type": "steps", "items": [ "They take the claim tool with one command.", "They click two corners, and the border lights up.", "They confirm, and the land is protected straight away." ] },
    { "type": "heading", "text": "Sharing a claim" },
    { "type": "text", "text": "Owners choose what each friend may do." },
    { "type": "list", "items": [ "Visit: use doors and buttons", "Build: place and break blocks", "Manage: open chests and invite others" ] },
    { "type": "heading", "text": "Commands" },
    { "type": "table", "head": [ "Command", "What it does" ], "rows": [ [ "/claim", "Gives the claim tool" ], [ "/claim trust <player>", "Shares the claim with a friend" ], [ "/claim list", "Shows every claim the player owns" ], [ "/claim remove", "Removes the claim they stand in" ] ] },
    { "type": "heading", "text": "Limits for each rank" },
    { "type": "code", "name": "claims.yml", "text": "limits:\n  default:\n    claims: 2\n    blocks: 2500\n  vip:\n    claims: 5\n    blocks: 10000" } ]',
  1, 'published', 1
);

insert into products (category_id, slug, name, summary, points, works, image, image_alt, price_cents, facts, blocks, server_limit, status, position) values (
  'plugins', 'shops', 'Player shops', 'Players set up shops and trade with each other.',
  array['Buy and sell from a menu', 'Works while the owner is away', 'Taxes and limits you set', 'A list of every shop to browse'],
  'Paper 1.20 to 1.21', '{ "src": "/pictures/products-shops.webp", "width": 1200, "height": 1080 }', 'A market stall with a striped awning and goods on the counter', 1299,
  '[ [ "Version", "1.0" ], [ "Licence", "One server" ], [ "Also needs", "Vault" ] ]',
  '[ { "type": "heading", "text": "What it does" },
    { "type": "text", "text": "Any player can turn a chest into a shop and set their own prices. Others buy from it even when the owner is offline." },
    { "type": "picture", "image": { "src": "/pictures/products-shops-close.webp", "width": 1600, "height": 900 }, "alt": "A market stall with crates of coloured goods on the counter", "caption": "Shops show what they sell and what it costs." },
    { "type": "heading", "text": "How players open a shop" },
    { "type": "steps", "items": [ "They put the items to sell in a chest.", "They click it with the item in hand and type a price.", "The shop opens, and the money goes to their balance." ] },
    { "type": "heading", "text": "Finding the best price" },
    { "type": "text", "text": "One menu lists every shop on the server. Players search for an item, sort by price and teleport to the shop." },
    { "type": "heading", "text": "Commands" },
    { "type": "table", "head": [ "Command", "What it does" ], "rows": [ [ "/shops", "Opens the list of every shop" ], [ "/shop sell <price>", "Sells the item in hand from a chest" ], [ "/shop buy <price>", "Buys that item from other players" ], [ "/shop history", "Shows the latest sales" ] ] },
    { "type": "heading", "text": "Settings" },
    { "type": "code", "name": "shops.yml", "text": "tax: 5            # percent of each sale\nmax-shops:\n  default: 3\n  vip: 10\nteleport-to-shop: true" } ]',
  1, 'published', 2
);

insert into products (category_id, slug, name, summary, points, works, image, image_alt, price_cents, facts, blocks, server_limit, status, position) values (
  'server-setups', 'survival', 'Survival', 'A relaxed server where players gather, build and trade together.',
  array['Spawn, homes and warps', 'Land claims and player shops', 'Player, staff and donor ranks', 'Economy and daily rewards'],
  'Paper 1.21', '{ "src": "/pictures/products-survival.webp", "width": 1200, "height": 1080 }', 'A cottage with trees, a pond and a small field on a grass block', 3999,
  '[ [ "Version", "1.0" ], [ "Licence", "One server" ], [ "Memory", "6 GB or more" ] ]',
  '[ { "type": "heading", "text": "What you get" },
    { "type": "text", "text": "A complete survival server with a spawn, an economy and everything set up to work together. Change the name and you can open it to players." },
    { "type": "picture", "image": { "src": "/pictures/products-survival-close.webp", "width": 1600, "height": 900 }, "alt": "A cottage with trees, a pond and a small field", "caption": "Players start at spawn, then head out and claim their own land." },
    { "type": "heading", "text": "Take a tour" },
    { "type": "video", "title": "A walk through the survival setup" },
    { "type": "heading", "text": "What’s inside" },
    { "type": "list", "items": [ "Spawn with warps, a shop area and crates", "Homes, teleport requests and random teleport", "Land claims and player shops", "Daily rewards, playtime rewards and voting", "Chat, tab list and scoreboard in one style" ] },
    { "type": "heading", "text": "Ranks" },
    { "type": "table", "head": [ "Rank", "What it can do" ], "rows": [ [ "Player", "2 homes, 2 claims, 3 shops" ], [ "VIP", "5 homes, 5 claims, 10 shops, coloured chat" ], [ "Moderator", "Kick, mute and check reports" ], [ "Admin", "Everything" ] ] },
    { "type": "heading", "text": "Setting it up" },
    { "type": "steps", "items": [ "Upload the files to your host.", "Add your licence and start the server.", "Join, make yourself admin and change the server name." ] } ]',
  1, 'published', 0
);

insert into products (category_id, slug, name, summary, points, works, image, image_alt, price_cents, facts, blocks, server_limit, status, position) values (
  'server-setups', 'lobby', 'Lobby', 'The first place players land, with a way into each of your game modes.',
  array['A portal for each server', 'Server selector menu', 'Scoreboard, tab list and chat', 'Protected from building and damage'],
  'Paper 1.21', '{ "src": "/pictures/products-lobby.webp", "width": 1200, "height": 1080 }', 'A stone plaza with two glowing gates and a beacon in the middle', 2499,
  '[ [ "Version", "1.0" ], [ "Licence", "One server" ], [ "Memory", "2 GB or more" ] ]',
  '[ { "type": "heading", "text": "What you get" },
    { "type": "text", "text": "A finished lobby for a network with more than one server. Players land here first and choose where to go." },
    { "type": "picture", "image": { "src": "/pictures/products-lobby-close.webp", "width": 1600, "height": 900 }, "alt": "Two glowing gates and a beacon on a stone plaza", "caption": "Each gate leads to one of your servers." },
    { "type": "heading", "text": "Choosing a server" },
    { "type": "text", "text": "Players walk through a gate or open the menu from the compass in their hand. Both show how many players are online on each server." },
    { "type": "heading", "text": "What’s inside" },
    { "type": "list", "items": [ "Gates and a compass menu", "Scoreboard, tab list and chat in one style", "Double jump and player hiding", "No damage, hunger or block breaking" ] },
    { "type": "heading", "text": "Setting it up" },
    { "type": "steps", "items": [ "Upload the files to your host.", "Add your licence and start the server.", "Connect it to your proxy and name each gate after a server." ] },
    { "type": "code", "name": "gates.yml", "text": "left:\n  server: survival\n  name: \"Survival\"\nright:\n  server: arena\n  name: \"PvP Arena\"" } ]',
  1, 'published', 1
);

insert into products (category_id, slug, name, summary, points, works, image, image_alt, price_cents, facts, blocks, server_limit, status, position) values (
  'server-setups', 'arena', 'PvP arena', 'Quick fights with kits, ready for players to jump straight in.',
  array['Kits to pick from a menu', 'Kill streaks and rewards', 'Leaderboards at spawn', 'Safe zone around the lobby'],
  'Paper 1.21', '{ "src": "/pictures/products-arena.webp", "width": 1200, "height": 1080 }', 'A sand arena with stone stands, banners and two crossed swords', 3499,
  '[ [ "Version", "1.0" ], [ "Licence", "One server" ], [ "Memory", "4 GB or more" ] ]',
  '[ { "type": "heading", "text": "What you get" },
    { "type": "text", "text": "A server made for quick fights. Players pick a kit, drop into the arena and are back in the fight seconds after they lose." },
    { "type": "picture", "image": { "src": "/pictures/products-arena-close.webp", "width": 1600, "height": 900 }, "alt": "Two crossed swords in a sand arena with stone stands", "caption": "The arena resets itself, so it always looks new." },
    { "type": "heading", "text": "Kits" },
    { "type": "table", "head": [ "Kit", "How it plays" ], "rows": [ [ "Knight", "Strong armour and a sword" ], [ "Archer", "Bow, light armour and speed" ], [ "Tank", "The most health, but slow" ], [ "Alchemist", "Potions to heal and weaken" ] ] },
    { "type": "heading", "text": "Rewards" },
    { "type": "list", "items": [ "Coins for every win, with more for a streak", "New kits and trails to spend them on", "Leaderboards at spawn for wins and streaks" ] },
    { "type": "heading", "text": "Setting it up" },
    { "type": "steps", "items": [ "Upload the files to your host.", "Add your licence and start the server.", "Join and change the kits from the menu." ] } ]',
  1, 'published', 2
);

