/** A starting point for each new entity: valid against the schema, with obvious placeholder text to replace. */
export function templateFor(kind: string, id: string): Record<string, unknown> {
	switch (kind) {
		case 'quests':
			return { id, title: 'New quest', source: '', summary: 'What this quest is about.', goals: [{ id: 'start', text: 'The first step.' }] };
		case 'choices':
			return { id, title: 'New choice', source: '', prompt: 'What do you do?', options: [{ id: 'yes', text: 'Yes.', effects: [], short_term: '', long_term: '' }] };
		case 'cutscenes':
			return { id, title: 'New scene', source: '', location: '', cast: [], lines: [{ stage: 'Something happens.' }] };
		case 'storyMaps':
			return { id, title: 'Battle story', source: '', art_ref: '', size: [10, 8], weather: '', features: [], foes: [], objectives: { win: ['Defeat every foe.'] }, triggers: [] };
		case 'npcs':
			return { id, name: 'New person', look: { color: '#4f86c6', shape: 'circle', sprite: 'human-1' }, home: '', bio: '', codex: `person.${id}` };
		case 'dialogues':
			return { id, npc: id, nodes: [{ id: 'hello', root: true, lines: ['"Hello, travellers."'], options: [{ text: 'Goodbye.', end: true }] }] };
		case 'fieldMaps':
			return {
				id,
				title: 'New map',
				tiles: ['TTTTTTTTTTTT', 'T..........T', 'T..........T', 'T....==....T', 'T..........T', 'T..........T', 'TTTTTTTTTTTT'],
				spawns: [{ id: 'start', x: 5, y: 5, facing: 'up' }],
				exits: [],
				npcs: [],
				objects: [],
				triggers: []
			};
		case 'battleMaps':
			return { id, name: 'New battle map', rows: ['..........', '..........', '....TT....', '..........', '..........', '..........', '..........', '..........'] };
		case 'monsters':
		case 'premadeHeroes':
			return {
				id,
				name: 'New creature',
				short: 'N',
				side: kind === 'monsters' ? 'monsters' : 'haterades',
				type: 'vermin',
				race: 'Beast',
				label: 'Beast, CR 1',
				hp: 10,
				ac: 13,
				touchAc: 11,
				flatFootedAc: 12,
				dexMod: 1,
				strMod: 1,
				init: 1,
				speedFt: 30,
				fort: 3,
				ref: 3,
				will: 0,
				feats: [],
				attacks: [{ name: 'Bite', bonus: 2, dice: '1d6', dmgMod: 1, crit: 'x2', mode: 'melee' }]
			};
		case 'encounters':
			return { id, title: 'New battle', map: '', party: { who: 'all', squares: [[1, 1]] }, foes: [], rewards: { xpEach: 300, gold: 20 }, text: {} };
		case 'items':
			return { kind: 'consumable', id, name: 'New item', price: 10, text: 'What it does.' };
		case 'shops':
			return { id, name: 'New shop', keeper: 'The keeper', stock: [] };
		case 'campTalks':
			return { id, party: 'custom', pair: ['lead', 'scout'], ranks: { C: [], B: [], A: [] } };
		case 'codex':
			return { id, tab: 'lore', title: 'New entry', body: '' };
		case 'scripts':
			return { id, name: 'New script', hooks: ['effect'], description: '', source: 'function run(ctx) {\n  // ctx.set({ my_flag: true });\n}\n' };
		case 'assets':
			return { id, kind: 'sprite', url: '', meta: {} };
		case 'disclosure':
			return { id, unlocks: ['battle.step'], when: 'battle:moved', coach: '' };
		default:
			return { id };
	}
}
