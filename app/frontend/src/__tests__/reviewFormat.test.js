import { reviewToHtml } from '../lib/reviewFormat';

const legacy = JSON.stringify({
  blocks: [{ key: 'a', text: 'Old review', type: 'unstyled', depth: 0, inlineStyleRanges: [{ offset: 0, length: 3, style: 'BOLD' }], entityRanges: [], data: {} }],
  entityMap: {},
});

test('converts legacy draft-js reviews to HTML', () => {
  expect(reviewToHtml(legacy)).toContain('<strong>Old</strong> review');
});

test('passes HTML reviews through', () => {
  expect(reviewToHtml('<p><em>New</em> review</p>')).toBe('<p><em>New</em> review</p>');
});

test('handles empty and non-draft JSON', () => {
  expect(reviewToHtml('')).toBe('');
  expect(reviewToHtml(null)).toBe('');
  expect(reviewToHtml('{"not":"draft"}')).toBe('{"not":"draft"}');
});
