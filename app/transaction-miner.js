const Transaction = require('../wallet/transaction')

class TransactionMiner {
  constructor({ blockchain, transactionPool, wallet, pubsub }) {
    this.blockchain = blockchain
    this.transactionPool = transactionPool
    this.wallet = wallet
    this.pubsub = pubsub
  }

  mineTransactions() {
    //get valid transactions from the transaction pool
    const validTransactions = this.transactionPool.validTransactions()
    //generate miner's reward
    validTransactions.push(
      Transaction.rewardTransaction({ minerWallet: this.wallet }),
    )
    //create a block with the valid transactions
    this.blockchain.addBlock({ data: validTransactions })
    //broadcast the updated blockchain
    this.pubsub.broadcastChain()
    //clear the transaction pool

    this.transactionPool.clear()
  }
}

module.exports = TransactionMiner
