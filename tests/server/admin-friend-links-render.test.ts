import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FriendLinksTable } from '../../src/components/admin/friend-links/FriendLinksTable';
import type { AdminFriendLink } from '../../src/components/admin/friend-links/types';

const validRecord: AdminFriendLink = {
  id: 'fl_fixture_valid',
  name: 'Valid site',
  url: 'https://example.com/',
  description: 'Test article',
  email: null,
  status: 'active',
  version: 1,
  reviewedBy: null,
  reviewedAt: null,
  publishedAt: null,
  createdAt: 1780000000000,
  updatedAt: 1780000000000,
  hasScreenshot: false,
};

test('友链列表在无名称的旧记录使用不完整网址时仍显示其他记录', () => {
  const html = renderToStaticMarkup(
    createElement(FriendLinksTable, {
      items: [
        validRecord,
        { ...validRecord, id: 'fl_fixture_legacy', name: null, url: 'legacy.example.org' },
      ],
    }),
  );

  assert.match(html, /Valid site/);
  assert.match(html, /legacy\.example\.org/);
  assert.doesNotMatch(html, /href="legacy\.example\.org"/);
  assert.match(html, /href="https:\/\/example\.com\//);
});

test('友链列表在旧记录的提交时间超出可显示范围时仍显示该记录', () => {
  const html = renderToStaticMarkup(
    createElement(FriendLinksTable, {
      items: [{ ...validRecord, createdAt: Number.MAX_SAFE_INTEGER }],
    }),
  );

  assert.match(html, /Valid site/);
  assert.match(html, /—/);
});
