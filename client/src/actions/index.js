import { apiFetch } from '../auth'
import { FETCH_KNOWN_ADDRESSES, FETCH_WALLET_INFO } from './types'

export const fetchWalletInfo = () => (dispatch) => {
  return apiFetch('/api/wallet-info')
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`)
      }
      return response.json()
    })
    .then((walletInfo) => {
      dispatch({ type: FETCH_WALLET_INFO, walletInfo })
    })
    .catch((error) => console.error('Failed to fetch wallet info:', error))
}

export const fetchKnownAddresses = () => (dispatch) => {
  return apiFetch('/api/known-addresses')
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`)
      }
      return response.json()
    })
    .then((knownAddresses) => {
      dispatch({ type: FETCH_KNOWN_ADDRESSES, knownAddresses })
    })
    .catch((error) => {
      console.error('Failed to fetch known addresses:', error)
    })
}
