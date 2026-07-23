const Wallet = require('./index')
const { verifySignature } = require('../utils')
const Transaction = require('./transaction')
const Blockchain = require('../blockchain/blockchain'),
  { STARTING_BALANCE } = require('../config')

describe('Wallet', () => {
  let wallet

  beforeEach(() => {
    wallet = new Wallet()
  })

  it('has a balance', () => {
    expect(wallet).toHaveProperty('balance')
  })

  it('has a `publicKey`', () => {
    expect(wallet).toHaveProperty('publicKey')
  })

  describe('signing data', () => {
    const data = 'foobar'

    it('verifies a signature', () => {
      expect(
        verifySignature({
          publicKey: wallet.publicKey,
          data,
          signature: wallet.sign(data),
        }),
      ).toBe(true)
    })

    it('does not verify an invalid signature', () => {
      expect(
        verifySignature({
          publicKey: wallet.publicKey,
          data,
          signature: new Wallet().sign(data),
        }),
      ).toBe(false)
    })
  })

  describe('createTransaction', () => {
    describe('when the amount exceeds the balance', () => {
      it('throws an error', () => {
        expect(() =>
          wallet.createTransaction({
            amount: 999999,
            recipient: 'recipient-public-key',
          }),
        ).toThrow('Amount exceeds balance')
      })
    })

    describe('and the amount is valid', () => {
      let transaction, amount, recipient, originalPublicKey

      beforeEach(() => {
        amount = 50
        recipient = 'recipient-public-key'
        originalPublicKey = wallet.publicKey
        transaction = wallet.createTransaction({ amount, recipient })
      })

      it('creates an instance of `Transaction`', () => {
        expect(transaction instanceof Transaction).toBe(true)
      })

      it('matches the transaction input with the spending public key', () => {
        expect(transaction.input.address).toEqual(originalPublicKey)
      })

      it('outputs the amount to the recipient', () => {
        expect(transaction.outputMap[recipient]).toEqual(amount)
      })

      it('rotates to a fresh public key for the change output', () => {
        expect(wallet.publicKey).not.toEqual(originalPublicKey)
        expect(transaction.outputMap[wallet.publicKey]).toEqual(
          wallet.balance - amount,
        )
        expect(transaction.changeAddress).toEqual(wallet.publicKey)
      })
    })

    describe('and a chain is passed', () => {
      it('calls `Wallet.calculateBalance`', () => {
        const calculateBalanceMock = jest.fn()
        const originalCalculateBalance = Wallet.calculateBalance
        Wallet.calculateBalance = calculateBalanceMock

        const originalPublicKey = wallet.publicKey
        const blockchain = new Blockchain()
        wallet.createTransaction({
          amount: 30,
          recipient: 'foo-recipient',
          chain: blockchain.chain,
        })

        expect(calculateBalanceMock).toHaveBeenCalledWith({
          chain: blockchain.chain,
          address: originalPublicKey,
        })

        Wallet.calculateBalance = originalCalculateBalance
      })
    })
  })

  describe('calculateBalance', () => {
    let blockchain
    beforeEach(() => {
      blockchain = new Blockchain()
    })

    describe('and there is no outputs for the wallet', () => {
      it('returns the `STARTING_BALANCE`', () => {
        expect(
          wallet.calculateBalance({
            chain: blockchain.chain,
            address: wallet.publicKey,
          }),
        ).toEqual(STARTING_BALANCE)
      })
    })

    describe('and there are outputs for the wallet', () => {
      let transactionOne, transactionTwo
      beforeEach(() => {
        transactionOne = new Wallet().createTransaction({
          amount: 50,
          recipient: wallet.publicKey,
        })
        transactionTwo = new Wallet().createTransaction({
          amount: 100,
          recipient: wallet.publicKey,
        })

        blockchain.addBlock({ data: [transactionOne, transactionTwo] })
      })
      it('adds the sum of the all outputs to the wallet balance', () => {
        expect(
          wallet.calculateBalance({
            chain: blockchain.chain,
            address: wallet.publicKey,
          }),
        ).toEqual(
          STARTING_BALANCE +
            transactionOne.outputMap[wallet.publicKey] +
            transactionTwo.outputMap[wallet.publicKey],
        )
      })

      describe('and the wallet has made a transaction', () => {
        let recentTransaction, sameBlockTransaction, nextBlockTransaction

        beforeEach(() => {
          recentTransaction = wallet.createTransaction({
            amount: 30,
            recipient: 'foo-recipient',
          })

          sameBlockTransaction = Transaction.rewardTransaction({
            minerWallet: wallet,
          })
          blockchain.addBlock({
            data: [recentTransaction, sameBlockTransaction],
          })

          nextBlockTransaction = new Wallet().createTransaction({
            amount: 50,
            recipient: wallet.publicKey,
          })
          blockchain.addBlock({ data: [nextBlockTransaction] })
        })

        it('returns the output of the recent transaction', () => {
          expect(
            wallet.calculateBalance({
              chain: blockchain.chain,
              address: wallet.publicKey,
            }),
          ).toEqual(
            recentTransaction.outputMap[wallet.publicKey] +
              sameBlockTransaction.outputMap[wallet.publicKey] +
              nextBlockTransaction.outputMap[wallet.publicKey],
          )
        })
      })
    })
  })
})
