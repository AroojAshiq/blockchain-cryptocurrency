const { STARTING_BALANCE } = require('../config')
const { ec, cryptoHash } = require('../utils')
const Transaction = require('./transaction')

class Wallet {
  constructor() {
    this.balance = STARTING_BALANCE
    this.keyPair = ec.genKeyPair()
    this.publicKey = this.keyPair.getPublic().encode('hex')
    // Retained so pending pool transactions can still be updated / looked up
    // after this wallet rotates to a fresh change key.
    this.spendingKeyPair = null
    this.spendingPublicKey = null
  }

  sign(data) {
    return this.keyPair.sign(cryptoHash(data))
  }

  createTransaction({ amount, recipient, chain }) {
    if (chain) {
      this.balance = Wallet.calculateBalance({
        chain,
        address: this.publicKey,
      })
    }

    if (amount > this.balance) {
      throw new Error('Amount exceeds balance')
    }

    const spendingKeyPair = this.keyPair
    const spendingPublicKey = this.publicKey
    const balance = this.balance

    // Fresh keys for the change output — each key pair signs at most once.
    this.keyPair = ec.genKeyPair()
    this.publicKey = this.keyPair.getPublic().encode('hex')
    this.spendingKeyPair = spendingKeyPair
    this.spendingPublicKey = spendingPublicKey

    return new Transaction({
      senderWallet: {
        balance,
        publicKey: spendingPublicKey,
        changeAddress: this.publicKey,
        sign: (data) => spendingKeyPair.sign(cryptoHash(data)),
      },
      amount,
      recipient,
      changeAddress: this.publicKey,
    })
  }

  /**
   * Sender view used when updating a pending transaction after key rotation.
   * Signs with the original spending key; change stays at the new public key.
   */
  asPendingSender() {
    if (!this.spendingKeyPair || !this.spendingPublicKey) {
      return this
    }

    return {
      balance: this.balance,
      publicKey: this.spendingPublicKey,
      changeAddress: this.publicKey,
      sign: (data) => this.spendingKeyPair.sign(cryptoHash(data)),
    }
  }

  calculateBalance({ chain, address }) {
    return Wallet.calculateBalance({ chain, address })
  }

  static isChangeAddress({ chain, address }) {
    for (let i = 1; i < chain.length; i++) {
      for (const transaction of chain[i].data) {
        if (
          transaction.changeAddress === address &&
          transaction.input &&
          transaction.input.address !== address
        ) {
          return true
        }
      }
    }
    return false
  }

  static calculateBalance({ chain, address }) {
    let hasConductedTransaction = false
    let outputsTotal = 0

    for (let i = chain.length - 1; i > 0; i--) {
      const block = chain[i]

      for (const transaction of block.data) {
        if (transaction.input.address === address) {
          hasConductedTransaction = true
        }

        const addressOutput = transaction.outputMap[address]

        if (addressOutput) {
          outputsTotal = outputsTotal + addressOutput
        }
      }

      if (hasConductedTransaction) {
        break
      }
    }

    if (hasConductedTransaction) {
      return outputsTotal
    }

    // Change addresses are funded only by the prior spend's leftover —
    // they must not receive the virtual STARTING_BALANCE endowment.
    const startingBalance = Wallet.isChangeAddress({ chain, address })
      ? 0
      : STARTING_BALANCE

    return startingBalance + outputsTotal
  }
}

module.exports = Wallet
