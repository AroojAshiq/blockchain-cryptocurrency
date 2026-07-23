import { combineReducers } from 'redux'
import knownAddressesReducer from './knownAddresses'
import walletReducer from './wallet'

export default combineReducers({
  wallet: walletReducer,
  knownAddresses: knownAddressesReducer,
})
