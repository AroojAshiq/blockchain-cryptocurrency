const { GENESIS_DATA, MINE_RATE } = require('./config')
const cryptoHash = require('./utils/crypto-hash')
const hexToBinary = require('hex-to-binary')

// Emit progress about this often so the UI stays responsive without flooding sockets.
const PROGRESS_BATCH_MS = 75

class Block {
  constructor({ timestamp, lastHash, hash, data, nonce, difficulty }) {
    this.timestamp = timestamp
    this.lastHash = lastHash
    this.hash = hash
    this.data = data
    this.nonce = nonce
    this.difficulty = difficulty
  }

  static genesis() {
    return new this(GENESIS_DATA)
  }

  static mineBlock({ lastBlock, data }) {
    let timestamp, hash
    const lastHash = lastBlock.hash
    let { difficulty } = lastBlock
    let nonce = 0

    do {
      nonce++
      timestamp = Date.now()
      difficulty = Block.adjustDifficulty({
        originalBlock: lastBlock,
        timestamp,
      })
      hash = cryptoHash(timestamp, lastHash, data, nonce, difficulty)
    } while (hexToBinary(hash).substring(0, difficulty) !== '0'.repeat(difficulty))

    return new this({
      timestamp,
      lastHash,
      data,
      hash,
      nonce,
      difficulty,
    })
  }

  /**
   * Same PoW as mineBlock, but yields the event loop between batches so
   * socket.io (and other I/O) can flush real-time progress to clients.
   */
  static mineBlockAsync({ lastBlock, data, onProgress }) {
    return new Promise((resolve) => {
      const lastHash = lastBlock.hash
      const startedAt = Date.now()
      let { difficulty } = lastBlock
      let nonce = 0
      let timestamp
      let hash

      const emitProgress = (status) => {
        if (!onProgress) return
        onProgress({
          status,
          nonce,
          difficulty,
          hash,
          elapsedMs: Date.now() - startedAt,
          targetMs: MINE_RATE,
        })
      }

      emitProgress('started')

      const step = () => {
        const batchStartedAt = Date.now()

        do {
          nonce++
          timestamp = Date.now()
          difficulty = Block.adjustDifficulty({
            originalBlock: lastBlock,
            timestamp,
          })
          hash = cryptoHash(timestamp, lastHash, data, nonce, difficulty)

          if (
            hexToBinary(hash).substring(0, difficulty) ===
            '0'.repeat(difficulty)
          ) {
            emitProgress('complete')
            return resolve(
              new Block({
                timestamp,
                lastHash,
                data,
                hash,
                nonce,
                difficulty,
              }),
            )
          }
        } while (Date.now() - batchStartedAt < PROGRESS_BATCH_MS)

        emitProgress('mining')
        setImmediate(step)
      }

      setImmediate(step)
    })
  }

  static adjustDifficulty({ originalBlock, timestamp }) {
    const { difficulty } = originalBlock

    if (difficulty < 1) return 1

    if (timestamp - originalBlock.timestamp > MINE_RATE) return difficulty - 1

    return difficulty + 1
  }
}

module.exports = Block
