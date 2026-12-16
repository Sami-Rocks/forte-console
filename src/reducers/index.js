export default function reducer(state, action) {
  if (action.type === 'monitoring/period') return { ...state, days: action.payload };
  return state;
}
