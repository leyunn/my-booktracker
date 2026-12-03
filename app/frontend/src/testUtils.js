import { render } from '@testing-library/react';
import { createStore } from 'redux';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import allReducers from './reducers';

export const renderWithStore = (ui, actions = []) => {
  const store = createStore(allReducers);
  actions.forEach((a) => store.dispatch(a));
  return { store, ...render(<Provider store={store}><MemoryRouter>{ui}</MemoryRouter></Provider>) };
};
