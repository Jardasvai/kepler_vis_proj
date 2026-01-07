import { createStore, combineReducers, applyMiddleware } from "redux";
import keplerGlReducer from "@kepler.gl/reducers";
import { thunk } from "redux-thunk";
import { taskMiddleware } from "react-palm/tasks";

// KeplerGL requires taskMiddleware so its async tasks (e.g., map style loads) run correctly.
const reducers = combineReducers({
  keplerGl: keplerGlReducer
});

export const store = createStore(
  reducers,
  {},
  applyMiddleware(taskMiddleware, thunk)
);
