const Blockchain = require('./blockchain')
const Block = require('../block')
const cryptoHash = require('../utils/crypto-hash')
const Wallet = require('../wallet')
const Transaction = require('../wallet/transaction')

describe('Blockchain', () => {
  let blockchain, newChain, originalChain, errorMock

  beforeEach(() => {
    blockchain = new Blockchain()
    newChain = new Blockchain()
    errorMock = jest.fn()

    originalChain = blockchain.chain
    global.console.error = errorMock
  })

  it('contains a `chain` Array instance', () => {
    expect(blockchain.chain instanceof Array).toBe(true)
  })

  it('starts with the genesis block', () => {
    expect(blockchain.chain[0]).toEqual(Block.genesis())
  })

  it('adds a new block to the chain', () => {
    const newData = 'foo bar'
    blockchain.addBlock({ data: newData })

    expect(blockchain.chain[blockchain.chain.length - 1].data).toEqual(newData)
  })

  describe('isValidChain()', () => {
    describe('when the chain does not start with the genesis block', () => {
      it('returns false', () => {
        blockchain.chain[0] = { data: 'fake-genesis' }

        expect(Blockchain.isValidChain(blockchain.chain)).toBe(false)
      })
    })

    describe('when the chain starts with the genesis block and has multiple blocks', () => {
      beforeEach(() => {
        blockchain.addBlock({ data: 'Bears' })
        blockchain.addBlock({ data: 'Beets' })
        blockchain.addBlock({ data: 'Battlestar Galactica' })
      })

      describe('and a lastHash reference has changed', () => {
        it('returns false', () => {
          blockchain.chain[2].lastHash = 'broken-lastHash'

          expect(Blockchain.isValidChain(blockchain.chain)).toBe(false)
        })
      })

      describe('and the chain contains a block with an invalid field', () => {
        it('returns false', () => {
          blockchain.chain[2].data = 'some-bad-and-evil-data'

          expect(Blockchain.isValidChain(blockchain.chain)).toBe(false)
        })
      })

      describe('and the chain contains a block with an invalid jumped difficulty', () => {
        it('returns false', () => {
          const lastBlock = blockchain.chain[blockchain.chain.length - 1]
          const lasthash = lastBlock.hash
          const timestamp = Date.now()
          const nonce = 0
          const data = []
          const difficulty = lastBlock.difficulty - 3
          const hash = cryptoHash(timestamp, nonce, difficulty, lasthash, data)
          const badBlock = new Block({
            timestamp,
            lastHash: lasthash,
            hash,
            data,
            difficulty,
            nonce,
          })
          blockchain.chain.push(badBlock)
          expect(Blockchain.isValidChain(blockchain.chain)).toBe(false)
        })
      })

      describe('and the chain does not contain any invalid blocks', () => {
        it('returns true', () => {
          expect(Blockchain.isValidChain(blockchain.chain)).toBe(true)
        })
      })
    })
  })

  describe('replaceChain()', () => {
    let logMock

    beforeEach(() => {
      errorMock = jest.fn()
      logMock = jest.fn()

      global.console.error = errorMock
      global.console.log = logMock
    })

    describe('when the new chain is not longer', () => {
      beforeEach(() => {
        newChain.chain[0] = { new: 'chain' }

        blockchain.replaceChain(newChain.chain)
      })

      it('does not replace the chain', () => {
        expect(blockchain.chain).toEqual(originalChain)
      })

      it('logs an error', () => {
        expect(errorMock).toHaveBeenCalled()
      })
    })

    describe('and the validateTransactions flag is true', () => {
      it('calla validTransactionData()', () => {
        const validTransactionData = jest.fn().mockReturnValue(true)
        blockchain.validTransactionData = validTransactionData
        newChain.addBlock({ data: 'foo' })
        blockchain.replaceChain(newChain.chain, true)
        expect(validTransactionData).toHaveBeenCalledWith({
          chain: newChain.chain,
        })
      })
    })

    describe('when the new chain is longer', () => {
      beforeEach(() => {
        newChain.addBlock({ data: 'Bears' })
        newChain.addBlock({ data: 'Beets' })
        newChain.addBlock({ data: 'Battlestar Galactica' })
      })

      describe('and the chain is invalid', () => {
        beforeEach(() => {
          newChain.chain[2].hash = 'some-fake-hash'

          blockchain.replaceChain(newChain.chain)
        })

        it('does not replace the chain', () => {
          blockchain.replaceChain(newChain.chain)

          expect(blockchain.chain).toEqual(originalChain)
        })

        it('logs an error', () => {
          expect(errorMock).toHaveBeenCalled()
        })
      })

      describe('and the chain is valid', () => {
        beforeEach(() => {
          blockchain.replaceChain(newChain.chain)
        })

        it('replaces the chain', () => {
          expect(blockchain.chain).toEqual(newChain.chain)
        })

        it('logs about the chain replacement', () => {
          expect(logMock).toHaveBeenCalled()
        })
      })
    })
  })

  describe('validTrasactionData', () => {
    let transaction, rewardTransaction, wallet

    beforeEach(() => {
      wallet = new Wallet()
      transaction = wallet.createTransaction({
        amount: 50,
        recipient: 'foo-address',
      })
      rewardTransaction = Transaction.rewardTransaction({ minerWallet: wallet })
    })

    describe('and the transaction data is valid', () => {
      it('returns true', () => {
        newChain.addBlock({ data: [transaction, rewardTransaction] })
        expect(Blockchain.isValidChain(newChain.chain)).toBe(true)
        expect(errorMock).not.toHaveBeenCalled()
      })
    })

    describe('the transaction data has multiple rewards', () => {
      it('returns false and logs an error', () => {
        newChain.addBlock({
          data: [transaction, rewardTransaction, rewardTransaction],
        })
        expect(Blockchain.validTransactionData({ chain: newChain.chain })).toBe(
          false,
        )
      })
    })

    describe('and the transact data has at one malformed outputMap', () => {
      describe('and the transaction is not the reward transaction', () => {
        it('returns false and logs an error', () => {
          transaction.outputMap[wallet.publicKey] = 999999
          newChain.addBlock({ data: [transaction, rewardTransaction] })
          expect(
            Blockchain.validTransactionData({ chain: newChain.chain }),
          ).toBe(false)
        })
      })
      describe('and the transaction is the reward transaction', () => {
        it('returns false and logs an error', () => {
          transaction.outputMap[wallet.publicKey] = 999999
          newChain.addBlock({ data: [transaction, rewardTransaction] })
          expect(
            Blockchain.validTransactionData({ chain: newChain.chain }),
          ).toBe(false)
        })
      })
    })

    describe('and the transaction data has at one malformed input', () => {
      it('returns false and logs an error', () => {
        transaction.input.amount = 999999
        const evilOutputMap = {
          [wallet.publicKey]: 8900,
          fooRecipient: 100,
        }

        const evilTransaction = {
          input: {
            timestamp: Date.now(),
            amount: wallet.balance,
            address: wallet.publicKey,
            signature: wallet.sign(evilOutputMap),
          },
          outputMap: evilOutputMap,
        }
        newChain.addBlock({ data: [evilTransaction, rewardTransaction] })
        expect(Blockchain.validTransactionData({ chain: newChain.chain })).toBe(
          false,
        )
        expect(errorMock).toHaveBeenCalled()
      })
    })

    describe('and a block constin mutiple identical transactions', () => {
      it('returns false and logs an error', () => {
        newChain.addBlock({
          data: [transaction, transaction, transaction, rewardTransaction],
        })
        expect(Blockchain.validTransactionData({ chain: newChain.chain })).toBe(
          false,
        )
        expect(errorMock).toHaveBeenCalled()
      })
    })
  })
})
