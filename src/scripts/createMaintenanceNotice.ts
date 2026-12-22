import {
	NoticeCampaignTable,
	NoticeCampaignType,
	NoticeTitlePrefixTable,
	NoticeType,
	PICK_UP_REGEX,
	TITLE_REGEX,
} from '../constants/index.js';
import type { NoticeParams } from '../types/index.js';
import { convertDateRange, sanitizeText } from '../utils/index.js';

const getDateRange = (elements: Element[], index: number): [string, string] => {
	const dateRangeEl = elements.at(index + 1);
	if (dateRangeEl === undefined) {
		throw new Error('cannot find date range element');
	}

	const dateRangeStr = dateRangeEl.textContent.trim();
	if (!dateRangeStr) {
		throw new Error('cannot find date range string');
	}

	return convertDateRange(sanitizeText(dateRangeStr));
};

const getCampaignTitle = (type: NoticeCampaignType, multiplier: number): string =>
	`育成キャンペーン「${type}ドロップ量${multiplier}倍」`;

const getRecollectPickUps = (elements: Element[]): string[] => {
	const index = elements.findIndex((el) => {
		const text = el.textContent.trim();
		return text.startsWith('▼選択募集対象') || text.startsWith('▶選択募集対象');
	});

	const pickUpEls: Element[] = [];
	for (let i = index + 1; i < index + 100; ++i) {
		const element = elements.at(i);
		if (element?.textContent.includes('★') !== true) {
			break;
		}

		pickUpEls.push(element);
	}

	const pickUps = pickUpEls.map((el) => {
		const match = el.textContent.match(PICK_UP_REGEX);
		if (!match) {
			throw new Error(`invalid pickUp text: ${el.textContent}`);
		}

		return match[0];
	});

	return pickUps;
};

const getRecollectPickUpTitle = (pickUps: string[]): string => `リコレクト募集：${pickUps.join('、')}`;

const createCampaignNotice = (elements: Element[], multiplier: number): NoticeParams => {
	const titleEl = elements.at(0);
	if (titleEl === undefined || titleEl.textContent === '') {
		throw new Error(`cannot find title element`);
	}

	const getCampaignType = (title: string): NoticeCampaignType | null => {
		const types = Object.values(NoticeCampaignType);
		for (const type of types) {
			if (title.endsWith(type)) {
				return type;
			}
		}
		return null;
	};
	const campaignType = getCampaignType(titleEl.textContent);
	if (campaignType === null) {
		throw new Error(`cannot find campaign type: ${titleEl.textContent}`);
	}

	const index = elements.findIndex((el) => el.textContent.trim().startsWith('▼開催'));
	const [startsAt, endsAt] = getDateRange(elements, index);

	const title = getCampaignTitle(campaignType, multiplier);

	return {
		subId: NoticeCampaignTable[campaignType],
		type: NoticeType.CAMPAIGNS,
		title,
		startsAt,
		endsAt,
	};
};

const _createCampaignNotices = (elements: Element[], multiplier: number): NoticeParams[] => {
	const types = Object.values(NoticeCampaignType);

	let sectionIndex = -1;
	const sections: Element[][] = [];

	while (elements.length > 0) {
		const element = elements.shift();
		if (!element) {
			throw new Error('cannot find element');
		}
		if (!element.textContent) {
			continue;
		}

		const text = sanitizeText(element.textContent);
		if (types.some((x) => text.endsWith(x))) {
			sectionIndex += 1;
			sections[sectionIndex] = [];
		}

		if (sectionIndex !== -1) {
			sections[sectionIndex]?.push(element);
		}
	}

	return sections.map((section) => createCampaignNotice(section, multiplier));
};

const createNotice = (id: number, title: string, elements: Element[]): NoticeParams[] => {
	{
		const index = elements.findIndex((el) => el.textContent.trim().startsWith('▼実施時間'));
		if (index !== -1) {
			const [startsAt, endsAt] = (() => {
				if (id === 530) {
					return ['2025-02-26T11:00', '2025-02-26T19:00'];
				}
				return getDateRange(elements, index);
			})();

			return [
				{
					type: NoticeType.MAINTENANCES,
					title: title.replace(/のお知らせ.*/, ''),
					startsAt,
					endsAt,
				},
			];
		}
	}

	{
		const titleEl = elements.find((el) => TITLE_REGEX.test(el.textContent));
		if (titleEl !== undefined && titleEl.textContent !== '') {
			const match = titleEl.textContent.match(TITLE_REGEX);
			const matchedTitle = match?.[1] ?? match?.[2];
			if (matchedTitle === undefined || matchedTitle === '') {
				throw new Error(`invalid title: ${titleEl.textContent}`);
			}

			const title = sanitizeText(matchedTitle, true);
			if (title) {
				if (title.includes('ガイドミッション')) {
					return [];
				}
				if (title.includes('ログインボーナス')) {
					return [];
				}
				if (title.includes('「Merry Christmas! アロナの特別プレゼント！」')) {
					return [];
				}
				if (title.includes('募集キャンペーン')) {
					return [];
				}
				if (title.startsWith('各種育成コンテンツ')) {
					return [];

					// const getCampaignMultiplier = (title: string): number | null => {
					// 	if (title.includes('2倍')) {
					// 		return 2;
					// 	}
					// 	if (title.includes('3倍')) {
					// 		return 3;
					// 	}
					// 	return null;
					// };
					// const multiplier = getCampaignMultiplier(title);
					// if (!multiplier) {
					// 	throw new Error(`cannot find campaign multiplier: ${title}`);
					// }

					// return createCampaignNotices(elements, multiplier);
				}
				if (title.includes('【イベント】「？？？」')) {
					// if (id === 299) {
					// 	return [
					// 		{
					// 			subId: 9,
					// 			type: NoticeType.EVENTS,
					// 			title: '【イベント】「D.U.シラトリ区 復旧作業」',
					// 			startsAt: '2023-03-12T11:00',
					// 			endsAt: '2023-03-22T10:59',
					// 		},
					// 	];
					// }

					// if (id === 634) {
					// 	return [
					// 		{
					// 			subId: 9,
					// 			type: NoticeType.EVENTS,
					// 			title: '【イベント】「ゲーム開発部のお掃除大作戦」',
					// 			startsAt: '2026-02-18T11:00',
					// 			endsAt: '2026-03-04T10:59',
					// 		},
					// 	];
					// }

					return [];
				}
				if (title.includes('シャーレの総決算with連邦生徒会')) {
					return [];
				}
				if (title.includes('特殊調査')) {
					return [];
				}
				if (title.includes('LimitedDash募集')) {
					return [];
				}
				if (title === 'スペシャルイベント「バレンタインの約束」') {
					if (id === 526) {
						return [
							{
								subId: 2,
								type: NoticeType.EVENTS,
								title: '【スペシャルイベント】「バレンタインの約束」',
								startsAt: '2025-02-12T11:00',
								endsAt: '2025-02-26T10:59',
							},
						];
					}

					const index = elements.findIndex((el) => {
						const text = el.textContent.trim();
						return text.startsWith('▼開催期間');
					});
					const [startsAt, endsAt] = getDateRange(elements, index);

					return [
						{
							subId: 2,
							type: NoticeType.EVENTS,
							title: '【スペシャルイベント】「バレンタインの約束」',
							startsAt,
							endsAt,
						},
					];
				}
				if (title.includes('リコレクト募集')) {
					const index = elements.findIndex((el) => {
						const text = el.textContent.trim();
						return text.startsWith('▼開催') || text.startsWith('▼第1回開催');
					});
					const [startsAt, endsAt] = (() => {
						if (id === 670) {
							return ['2026-07-08T19:00', '2026-07-15T03:59'];
						}
						return getDateRange(elements, index);
					})();

					const pickUps = getRecollectPickUps(elements);

					return [
						{
							type: NoticeType.PICK_UPS,
							title: getRecollectPickUpTitle(pickUps),
							startsAt,
							endsAt,
						},
					];
				}
				if (title.includes('アンコール募集')) {
					const index = elements.findIndex((el) => {
						const text = el.textContent.trim();
						return text.startsWith('▼開催期間');
					});
					const [startsAt, endsAt] = getDateRange(elements, index);

					return [
						{
							type: NoticeType.PICK_UPS,
							title: 'アンコール募集',
							startsAt,
							endsAt,
						},
					];
				}

				if (elements.some((el) => el.textContent.trim().startsWith('▼実装日時'))) {
					return [];
				}

				const getType = (): NoticeType | null => {
					for (const [prefix, type] of NoticeTitlePrefixTable) {
						if (title.startsWith(prefix)) {
							return type;
						}
					}
					return null;
				};
				const type = getType();
				if (type === null) {
					throw new Error(`cannot find type: ${title}`);
				}
				if (type === NoticeType.EVENTS) {
					return [];
				}

				const index = elements.findIndex((el) => {
					const text = el.textContent.trim();
					return text.startsWith('▼開催') || text.startsWith('▼第1回開催');
				});
				const [startsAt, endsAt] = getDateRange(elements, index);

				if (id === 384 && type === NoticeType.TOTAL_ASSULTS) {
					return [
						{
							type,
							title: title.replace('？？？', 'クロカゲ'),
							startsAt,
							endsAt,
						},
					];
				}

				return [
					{
						type,
						title,
						startsAt,
						endsAt,
					},
				];
			}
		}
	}

	return [];
};

export const createMaintenanceNotices = (id: number, title: string, document: Document): NoticeParams[] => {
	const elements = Array.from(document.querySelectorAll('body > *'));

	if (elements.length === 0) {
		throw new Error('cannot find elements');
	}

	let sectionIndex = 0;
	const sections: Element[][] = [[]];

	while (elements.length > 0) {
		const element = elements.shift();
		if (!element) {
			throw new Error('cannot find element');
		}

		if (element.tagName === 'HR') {
			sectionIndex += 1;
			sections[sectionIndex] = [];
			continue;
		}

		sections[sectionIndex]?.push(element);
	}

	return sections.flatMap((section) => createNotice(id, title, section));
};
