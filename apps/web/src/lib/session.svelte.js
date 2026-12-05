const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('vigia_token') : null;

export const session = $state({
  ready: false,
  token: stored,
  user: null
});

export function setSession(token, user) {
  session.token = token;
  session.user = user;
  if (token) localStorage.setItem('vigia_token', token);
  else localStorage.removeItem('vigia_token');
}
