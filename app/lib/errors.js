// A network failure has no err.response; reading .status off it used to crash the handler.
const upstreamStatus = (err) => {
  const status = err.response && err.response.status;
  return status >= 400 && status < 600 ? status : 502;
};

const sendUpstreamError = (res, err) => {
  console.error('Google API error:', err.message);
  res.status(upstreamStatus(err)).send('Google Books request failed');
};

module.exports = { upstreamStatus, sendUpstreamError };
