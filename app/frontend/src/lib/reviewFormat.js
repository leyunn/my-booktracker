import draftToHtml from 'draftjs-to-html';

// Reviews written before the Tiptap editor were saved as draft-js raw JSON; newer ones are HTML.
export const reviewToHtml = (review) => {
  if (!review) return '';
  try {
    const raw = JSON.parse(review);
    if (raw && Array.isArray(raw.blocks)) return draftToHtml(raw);
  } catch (e) {
    // Not JSON, so it is already HTML.
  }
  return review;
};
