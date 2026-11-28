// All API requests route through the Spring Cloud API Gateway (port 8080 proxied at /api in Vite)
const BASE = '/api';

async function req(method, path, body) {
  const token = localStorage.getItem('jwt');
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    throw new Error(data?.message || data?.error || `Request failed (${res.status}). Verify API Gateway is running on port 8080.`);
  }
  return data;
}

const q = (o) => new URLSearchParams(o).toString();

export const api = {
  // -------------------------------------------------------------
  // 1. User & Authentication Service (JWT Auth, Role RBAC)
  // -------------------------------------------------------------
  signup: (userData) => req('POST', '/user/signup', userData),
  signin: (username, password) => req('POST', '/user/signin', { username, password }),
  validate: () => req('GET', '/user/validate'),
  getProfile: (username) => req('GET', `/user/profile/${username}`),
  getAllUsers: () => req('GET', '/user/all'),

  // -------------------------------------------------------------
  // 2. Academic Catalog Microservice (CRUD on Academic Resources)
  // -------------------------------------------------------------
  getCatalog: (category, type) => {
    const params = {};
    if (category) params.category = category;
    if (type) params.type = type;
    const queryStr = Object.keys(params).length ? `?${q(params)}` : '';
    return req('GET', `/catalog${queryStr}`);
  },
  getBookById: (id) => req('GET', `/catalog/${id}`),
  getBookByIsbn: (isbn) => req('GET', `/catalog/isbn/${isbn}`),
  searchCatalog: (query) => req('GET', `/catalog/search?${q({ query: query || '' })}`),
  addBook: (book) => req('POST', '/catalog', book),
  updateBook: (id, book) => req('PUT', `/catalog/${id}`, book),
  deleteBook: (id) => req('DELETE', `/catalog/${id}`),
  seedCatalog: () => req('POST', '/catalog/seed'),

  // -------------------------------------------------------------
  // 3. Circulation Microservice (Issue, Return, Renew, FeignClient)
  // -------------------------------------------------------------
  issueBook: (bookId, userId, username, userRole) =>
    req('POST', `/circulation/issue?${q({ bookId, userId, username, userRole })}`),
  returnBook: (recordId) => req('POST', `/circulation/return/${recordId}`),
  renewBook: (recordId) => req('POST', `/circulation/renew/${recordId}`),
  getAllCirculation: () => req('GET', '/circulation'),
  getUserLoans: (username) => req('GET', `/circulation/user/${username}`),
  getActiveLoans: () => req('GET', '/circulation/active'),
  getOverdueLoans: () => req('GET', '/circulation/overdue'),
  deleteCirculation: (id) => req('DELETE', `/circulation/${id}`),

  // -------------------------------------------------------------
  // 4. Digital Resource Microservice (Load Balancing with RestClient)
  // -------------------------------------------------------------
  requestDigitalAccess: (bookId, userId, username, accessType = 'ONLINE_READ') =>
    req('POST', `/digital/access?${q({ bookId, userId, username, accessType })}`),
  placeHoldReservation: (bookId, userId, username) =>
    req('POST', `/digital/reserve?${q({ bookId, userId, username })}`),
  getAllDigitalAccess: () => req('GET', '/digital'),
  getUserDigitalAccess: (username) => req('GET', `/digital/user/${username}`),
  getActiveDigitalAccess: () => req('GET', '/digital/active'),
  cancelReservation: (id) => req('PUT', `/digital/${id}/cancel`),
  deleteDigitalAccess: (id) => req('DELETE', `/digital/${id}`),
};
