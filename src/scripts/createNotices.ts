import { JSDOM } from 'jsdom';
import { NOTICE_ID_FILTER, NOTICE_TITLE_FILTER } from '../constants/index.js';
import type { News, Notice } from '../types/index.js';
import { convertUrl, getId, sanitizeText } from '../utils/index.js';
import { createEventNotice } from './createEventNotice.js';
import { createLiveEventNotice } from './createLiveEventNotice.js';
import { createLiveStreamNotice } from './createLiveStreamNotice.js';
import { createMaintenanceNotices } from './createMaintenanceNotice.js';
import { createPickUpNotice } from './createPickUpNotice.js';

const isTitleFiltered = (title: string): boolean =>
	NOTICE_TITLE_FILTER.some(({ value, position }) => {
		switch (position) {
			case 'start': {
				return title.startsWith(value);
			}
			case 'end': {
				return title.endsWith(value);
			}
			case 'include': {
				return title.includes(value);
			}
		}
	});

export const createNotices = (news: News): Notice[] => {
	const title = sanitizeText(news.summary);

	if (NOTICE_ID_FILTER.includes(news.id)) {
		return [];
	}
	if (isTitleFiltered(title)) {
		return [];
	}

	if (!title) {
		throw new Error('cannot find title');
	}

	console.log('title', news.id, title);

	const { content } = news;
	if (!content) {
		throw new Error('cannot find content');
	}

	const { document } = new JSDOM(content).window;

	const url = convertUrl(news.id);

	if (title.includes('ピックアップ募集')) {
		const { subId, ...notice } = createPickUpNotice(document);
		return [
			{
				id: getId(notice.type, notice.startsAt, subId),
				...notice,
				url,
			},
		];
	}

	if (title.includes('メンテナンスのお知らせ')) {
		const notices = createMaintenanceNotices(news.id, title, document);
		return notices.map(({ subId, ...notice }) => ({
			id: getId(notice.type, notice.startsAt, subId),
			...notice,
			url,
		}));
	}

	if (title.includes('臨時メンテナンス')) {
		const notices = createMaintenanceNotices(news.id, title, document);
		return notices.map(({ subId, ...notice }) => ({
			id: getId(notice.type, notice.startsAt, subId),
			...notice,
			url,
		}));
	}

	if (title.includes('イベント】')) {
		const { subId, ...notice } = createEventNotice(document);
		return [
			{
				id: getId(notice.type, notice.startsAt, subId),
				...notice,
				url,
			},
		];
	}

	if (title.includes('ブルアカらいぶ') || title.includes('生放送')) {
		const { subId, ...notice } = createLiveStreamNotice(title, document);
		return [
			{
				id: getId(notice.type, notice.startsAt, subId),
				...notice,
				url,
			},
		];
	}

	if (title.includes('ブルアカふぇす')) {
		const notices = createLiveEventNotice(news.id);
		return notices.map(({ subId, ...notice }) => ({
			id: getId(notice.type, notice.startsAt, subId),
			...notice,
			url,
		}));
	}

	if (title.includes('大決戦正式版開催予告')) {
		return [
			{
				id: '10923081601',
				type: 9,
				title: '大決戦 「屋外戦・ペロロジラ」',
				startsAt: '2023-08-16T19:00',
				endsAt: '2023-08-23T03:59',
				url: 'https://bluearchive.jp/news/newsJump/347',
			},
		];
	}

	throw new Error(`invalid title: ${news.id} ${title}`);
};
