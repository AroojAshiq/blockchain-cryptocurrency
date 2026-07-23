// Target block time (ms). Higher = longer/harder proof-of-work before difficulty drops.
const MINE_RATE = 15000
const INITIAL_DIFFICULTY = 3

const GENESIS_DATA = {
  timestamp: 1,
  lastHash: '-----',
  hash: 'hash-one',
  difficulty: INITIAL_DIFFICULTY,
  nonce: 0,
  data: [],
}

const STARTING_BALANCE = 1000

const REWARD_INPUT = { address: '*authorized-reward*' }
const MINING_REWARD = 50
module.exports = {
  GENESIS_DATA,
  MINE_RATE,
  STARTING_BALANCE,
  REWARD_INPUT,
  MINING_REWARD,
}
