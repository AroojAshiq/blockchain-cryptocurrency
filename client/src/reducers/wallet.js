import { FETCH_WALLET_INFO } from '../actions/types'

const INITIAL_STATE = {
  address: '',
  balance: 0,
  loaded: false,
}

const walletReducer = (state = INITIAL_STATE, action) => {
  switch (action.type) {
    case FETCH_WALLET_INFO:
      return { ...action.walletInfo, loaded: true }
    default:
      return state
  }
}

export default walletReducer
