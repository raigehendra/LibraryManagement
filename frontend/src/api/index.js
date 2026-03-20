import axios from 'axios';

const API = axios.create({ baseURL: '/api' });

API.interceptors.request.use(cfg => {
  const token = localStorage.getItem('lms_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

export const authAPI = {
  register: (data) => API.post('/auth/register', data),
  login:    (data) => API.post('/auth/login', data),
  me:       ()     => API.get('/auth/me'),
};

export const booksAPI = {
  getAll:     (params) => API.get('/books', { params }),
  getById:    (id)     => API.get(`/books/${id}`),
  create:     (data)   => API.post('/books', data),
  update:     (id, d)  => API.put(`/books/${id}`, d),
  delete:     (id)     => API.delete(`/books/${id}`),
  byCategory: ()       => API.get('/books/stats/categories'),
};

export const borrowAPI = {
  borrow:     (data) => API.post('/borrow', data),
  return:     (id)   => API.post(`/borrow/return/${id}`),
  myBorrows:  ()     => API.get('/borrow/my'),
  allBorrows: (p)    => API.get('/borrow/all', { params: p }),
  stats:      ()     => API.get('/borrow/stats'),
};

export const usersAPI = {
  getAll:     (p)  => API.get('/users', { params: p }),
  toggle:     (id) => API.put(`/users/${id}/status`),
  categories: ()   => API.get('/users/categories'),
  authors:    ()   => API.get('/users/authors'),
};

export default API;