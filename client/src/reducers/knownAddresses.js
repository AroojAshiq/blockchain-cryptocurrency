import { FETCH_KNOWN_ADDRESSES } from '../actions/types'

const INITIAL_STATE = {
  addresses: [],
  loaded: false,
}

const knownAddressesReducer = (state = INITIAL_STATE, action) => {
  switch (action.type) {
    case FETCH_KNOWN_ADDRESSES:
      return { addresses: action.knownAddresses, loaded: true }
    default:
      return state
  }
}

export default knownAddressesReducer
