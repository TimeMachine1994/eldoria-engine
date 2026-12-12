/**
 * Learn to play (WBS 7): about ten minutes in a drill yard. Sergeant Brask runs four drills, each teaching one
 * thing, and the battle HUD shows each control the first time it is needed (engine view/disclosure.ts):
 *  1. Move and attack: one beetle, open ground.
 *  2. Terrain and flanking: undergrowth, a hill, two beetles to surround.
 *  3. Threat zones: a beetle next to you; leaving it provokes, so a 5-foot step or Withdraw is the answer.
 *  4. Spells and items: a cluster of beetles for Grease, Magic Missile or a fire flask.
 * Between drills: the purse, the stall and the campfire. The last talk graduates the player.
 * It reuses Eldoria's items and beetle stat block, so the numbers match the real game.
 */
import { Campaign, SCHEMA_VERSION, type CampaignInput } from '@eldoria/schema';
import { ELDORIA } from '@eldoria/content-eldoria';

const beetle = ELDORIA.monsters.find((m) => m.id === 'fire_beetle')!;
const DRILLS = ['drill_1', 'drill_2', 'drill_3', 'drill_4'] as const;
const done = (d: string) => ({ flag: `${d}_done`, is: true });

const party7 = (x0: number, y0: number): Array<[number, number]> => [
	[x0, y0],
	[x0, y0 + 1],
	[x0 - 1, y0],
	[x0 - 1, y0 + 1],
	[x0, y0 - 1],
	[x0 - 1, y0 - 1],
	[x0, y0 + 2]
];

const drillMap = (id: string, title: string, objective: string) => ({
	id,
	title,
	source: 'Learn to play',
	art_ref: 'drill grounds',
	size: [10, 7] as [number, number],
	weather: 'A clear morning in the drill yard.',
	features: [],
	foes: [{ id: 'beetle', count: '1+' }],
	objectives: { win: [objective] },
	triggers: [{ id: `${id}_won`, on: 'battle_won' as const, do: [{ set: { [`${id}_done`]: true } }] }]
});

const doc: CampaignInput = {
	schemaVersion: SCHEMA_VERSION,
	meta: {
		id: 'tutorial',
		title: 'Learn to play',
		blurb: 'Ten minutes in the drill yard. Each control appears the first time you need it.',
		author: 'Eldoria',
		start: { map: 'drill_yard', spawn: 'start' },
		party: { modes: ['custom', 'haterades'], size: 4 },
		difficulties: ['story', 'normal', 'hard']
	},
	flags: {
		gold: { type: 'int', default: 40, about: 'Party gold. The stall lesson spends some of it.' },
		...Object.fromEntries(DRILLS.map((d, i) => [`${d}_done`, { type: 'bool' as const, default: false, about: `Drill ${i + 1} is won.` }]))
	},
	quests: [
		{
			id: 'learn_to_play',
			title: 'Learn to play',
			source: 'Learn to play',
			main: true,
			summary: 'Sergeant Brask runs four short drills. Finish them to graduate.',
			goals: [
				{ id: 'talk', text: 'Walk up to Sergeant Brask and talk to him.' },
				{ id: 'drill_2', when: done('drill_1'), text: 'Drill 2: terrain and flanking. Talk to the sergeant.' },
				{ id: 'drill_3', when: done('drill_2'), text: 'Drill 3: threat zones. Talk to the sergeant.' },
				{ id: 'drill_4', when: done('drill_3'), text: 'Drill 4: spells and items. Talk to the sergeant.' },
				{ id: 'graduate', when: done('drill_4'), text: 'Rest at the campfire if you like, then report to the sergeant.' },
				{ id: 'done', when: { flag: 'graduated', is: true }, text: 'You are ready. Start a real run from Home.' }
			],
			on_done: [{ add: { gold: 10 } }]
		}
	],
	choices: [],
	cutscenes: [],
	storyMaps: [
		drillMap('drill_1', 'Drill 1: move and attack', 'Beat the beetle.'),
		drillMap('drill_2', 'Drill 2: terrain and flanking', 'Beat both beetles.'),
		drillMap('drill_3', 'Drill 3: threat zones', 'Beat the beetle without walking into its bites.'),
		drillMap('drill_4', 'Drill 4: spells and items', 'Clear the beetle nest.')
	],
	npcs: [
		{
			id: 'brask',
			name: 'Sergeant Brask',
			look: { color: '#8a5a2b', shape: 'square', sprite: 'dwarf-2' },
			home: 'drill_yard',
			bio: 'Runs the guild drill yard. Has trained more heroes than he has teeth left.',
			codex: 'person.brask'
		}
	],
	dialogues: [
		{
			id: 'brask',
			npc: 'brask',
			nodes: [
				{
					id: 'after',
					root: true,
					when: { flag: 'graduated', is: true },
					lines: ['"Still here? The real road waits. Start a run from Home."'],
					options: [{ text: 'Goodbye.', end: true }]
				},
				{
					id: 'graduate',
					root: true,
					when: done('drill_4'),
					lines: ['"Four drills, four wins. You move like a squad now."', '"Last word: when a fight goes wrong, Undo is free until a die is rolled."'],
					options: [{ text: 'We are ready.', effects: [{ set: { graduated: true } }, { quest: { learn_to_play: 'done' } }], goto: 'after' }]
				},
				{
					id: 'd4',
					root: true,
					when: done('drill_3'),
					lines: [
						'"Drill four: magic and gear. Beetles bunch up. Grease or a fire flask catches several at once."',
						'"Pick the spell from the action box, then tap where it lands."'
					],
					options: [{ text: 'Start drill 4.', effects: [{ battle: 'drill_4' }], end: true }, { text: 'Not yet.', end: true }]
				},
				{
					id: 'd3',
					root: true,
					when: done('drill_2'),
					lines: [
						'"Drill three: threat zones. A foe gets a free bite when you walk out of reach next to it."',
						'"A 5-foot step never provokes. Withdraw gets you clear, but costs the whole turn."'
					],
					options: [{ text: 'Start drill 3.', effects: [{ battle: 'drill_3' }], end: true }, { text: 'Not yet.', end: true }]
				},
				{
					id: 'd2',
					root: true,
					when: done('drill_1'),
					lines: [
						'"Drill two: ground matters. Undergrowth hides you, a hill gives you the high ground."',
						'"Two heroes on opposite sides of a foe flank it: +2 to hit, and rogues strike harder."'
					],
					options: [{ text: 'Start drill 2.', effects: [{ battle: 'drill_2' }], end: true }, { text: 'Not yet.', end: true }]
				},
				{
					id: 'd1',
					root: true,
					lines: [
						'"So you want to be heroes. Good. Drill one: move and attack."',
						'"Tap a white dot to move. Tap the beetle to see your odds, then Confirm."'
					],
					options: [{ text: 'Start drill 1.', effects: [{ battle: 'drill_1' }], end: true }, { text: 'Not yet.', end: true }]
				}
			]
		}
	],
	fieldMaps: [
		{
			id: 'drill_yard',
			title: 'The drill yard',
			tiles: [
				'TTTTTTTTTTTTTT',
				'T............T',
				'T..HH....s...T',
				'T..HD........T',
				'T.....====...T',
				'T.....=..=...T',
				'T.s...====...T',
				'T............T',
				'TTTTTTTTTTTTTT'
			],
			spawns: [{ id: 'start', x: 7, y: 7, facing: 'up' }],
			exits: [],
			npcs: [{ id: 'brask', npc: 'brask', x: 7, y: 3, facing: 'down' }],
			objects: [
				{ id: 'sign', kind: 'sign', name: 'Drill board', x: 5, y: 1, text: 'Four drills. Talk to the sergeant to start each one. Walk: tap the ground, or use the arrow keys.', label: true },
				{ id: 'stall', kind: 'shop', name: 'Quartermaster', x: 11, y: 2, ref: 'drill_stall', label: true },
				{ id: 'camp', kind: 'camp', name: 'Campfire', x: 11, y: 6, label: true }
			],
			triggers: []
		}
	],
	fieldFlags: { graduated: { type: 'bool', default: false, about: 'The sergeant passed the party (set in his talk).' } },
	battleMaps: [
		{ id: 'drill_open', name: 'Drill: open ground', rows: ['........', '........', '........', '........', '........', '........'] },
		{ id: 'drill_ground', name: 'Drill: terrain', rows: ['..TT......', '..TT...^^.', '.......^^.', '..........', '...TT.....', '...TT.....', '..........'] },
		{ id: 'drill_lane', name: 'Drill: the lane', rows: ['##########', '..........', '..........', '..........', '##########'] },
		{ id: 'drill_nest', name: 'Drill: beetle nest', rows: ['..........', '..........', '.....r....', '..........', '..........', '..........'] }
	],
	monsters: [beetle, { ...beetle, id: 'drill_beetle', name: 'Drill beetle', label: 'Drill beetle (blunted)', hp: 6, attacks: beetle.attacks.map((a) => ({ ...a, bonus: a.bonus - 2 })) }],
	encounters: [
		{
			id: 'drill_1',
			title: 'Drill 1',
			map: 'drill_open',
			party: { who: 'all', squares: party7(1, 2) },
			foes: [{ id: 'b1', monster: 'drill_beetle', short: 'B', at: [6, 2] }],
			rewards: { xpEach: 0, gold: 15 },
			text: { winHeadline: 'Drill 1 passed.', won: ['Next: talk to the sergeant again.'], lost: ['The sergeant laughs and calls it a draw. Try again.'] },
			storyMap: 'drill_1'
		},
		{
			id: 'drill_2',
			title: 'Drill 2',
			map: 'drill_ground',
			party: { who: 'all', squares: party7(1, 3) },
			foes: [
				{ id: 'b1', monster: 'drill_beetle', short: 'B1', at: [6, 3] },
				{ id: 'b2', monster: 'drill_beetle', short: 'B2', at: [8, 4] }
			],
			rewards: { xpEach: 0, gold: 15 },
			text: { winHeadline: 'Drill 2 passed.', won: ['Flanking and high ground: free bonuses for standing in the right place.'] },
			storyMap: 'drill_2'
		},
		{
			id: 'drill_3',
			title: 'Drill 3',
			map: 'drill_lane',
			party: { who: 'all', squares: [[1, 2], [1, 1], [1, 3], [0, 2], [0, 1], [0, 3], [2, 1]] },
			foes: [{ id: 'b1', monster: 'fire_beetle', short: 'B', at: [2, 2], tuning: { story: { hp: 6 }, normal: { hp: 8 } } }],
			rewards: { xpEach: 0, gold: 15 },
			text: { winHeadline: 'Drill 3 passed.', won: ['Orange flags mark squares that provoke. Step, withdraw, or take the hit on purpose.'] },
			storyMap: 'drill_3'
		},
		{
			id: 'drill_4',
			title: 'Drill 4',
			map: 'drill_nest',
			party: { who: 'all', squares: party7(1, 3) },
			foes: [
				{ id: 'b1', monster: 'drill_beetle', short: 'B1', at: [6, 2] },
				{ id: 'b2', monster: 'drill_beetle', short: 'B2', at: [7, 3] },
				{ id: 'b3', monster: 'drill_beetle', short: 'B3', at: [6, 4] }
			],
			rewards: { xpEach: 0, gold: 15 },
			text: { winHeadline: 'Drill 4 passed.', won: ['Report to the sergeant to graduate.'] },
			storyMap: 'drill_4'
		}
	],
	items: ELDORIA.items,
	shops: [{ id: 'drill_stall', name: 'Quartermaster', keeper: 'The quartermaster', stock: ['potionCureLight', 'alchemistsFire', 'scrollGrease', 'dagger', 'sling'] }]
};

export const TUTORIAL = Campaign.parse(doc);
