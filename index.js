const bodyParser = require('body-parser')
const express = require('express')
const Blockchain = require('./blockchain/blockchain')
const PubSub = require('./app/pubsub')
const request = require('request')
const TransactionPool = require('./wallet/transaction-pool')
const Wallet = require('./wallet')
const TransactionMiner = require('./app/transaction-miner')
const path = require('path')

ROOT_NODE_ADDRESS = 'http://localhost:3000'
const app = express()
const blockchain = new Blockchain()
const transactionPool = new TransactionPool()
const wallet = new Wallet()
const pubsub = new PubSub({ blockchain, transactionPool, wallet })
const transactionMiner = new TransactionMiner({
  blockchain,
  transactionPool,
  wallet,
  pubsub,
})
setTimeout(() => pubsub.broadcastChain(), 1000)

app.use(bodyParser.json())
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.sendStatus(200)
  }

  next()
})

app.get('/api/blocks', (req, res) => {
  res.json(blockchain.chain)
})

app.get('/api/blocks/length', (req, res) => {
  res.json(blockchain.chain.length)
})

app.get('/api/blocks/:id', (req, res) => {
  const { id } = req.params
  const start = (id - 1) * 5
  const end = id * 5

  res.json(blockchain.chain.slice(start, end))
})

app.post('/api/transactions', (req, res) => {
  const { amount, recipient } = req.body
  let transaction = transactionPool.existingTransaction({
    inputAddress: wallet.publicKey,
  })
  try {
    if (transaction) {
      transaction.update({ senderWallet: wallet, recipient, amount })
    } else {
      transaction = wallet.createTransaction({
        amount,
        recipient,
        chain: blockchain.chain,
      })
    }
  } catch (error) {
    res.status(400).json({ type: 'error', message: error.message })
  }
  transactionPool.setTransaction(transaction)
  pubsub.broadcastTransaction(transaction)
  console.log('transaction pool', transactionPool)
  res.json({ transaction, type: 'success' })
})

app.get('/api/known-addresses', (req, res) => {
  const addressMap = {}

  for (let block of blockchain.chain) {
    for (let transaction of block.data) {
      const recipient = Object.keys(transaction.outputMap)

      recipient.forEach((recipient) => {
        addressMap[recipient] = recipient
      })
    }
  }
  res.json(Object.keys(addressMap))
})

app.get('/api/transaction-pool-map', (req, res) => {
  res.json(transactionPool.transactionMap)
})

app.post('/api/mine', (req, res) => {
  const { data } = req.body

  blockchain.addBlock({ data })

  pubsub.broadcastChain()

  res.redirect('/api/blocks')
})

app.get('/api/mine-transactions', (req, res) => {
  transactionMiner.mineTransactions()
  res.redirect('/api/blocks')
})

app.get('/api/wallet-info', (req, res) => {
  const address = wallet.publicKey

  res.json({
    address,
    balance: Wallet.calculateBalance({ chain: blockchain.chain, address }),
  })
})

app.use(express.static(path.join(__dirname, 'client', 'dist')))

app.get('/{*splat}', (req, res) => {
  res.sendFile(path.resolve(__dirname, 'client', 'dist', 'index.html'))
})

const syncWithRootState = () => {
  request(
    { url: `${ROOT_NODE_ADDRESS}/api/blocks` },
    (error, response, body) => {
      if (!error && response.statusCode === 200) {
        const rootChain = JSON.parse(body)
        console.log('replace chain on a sync with', rootChain)
        blockchain.replaceChain(rootChain)
      }
    },
  )
  request(
    { url: `${ROOT_NODE_ADDRESS}/api/transaction-pool-map` },
    (error, response, body) => {
      if (!error && response.statusCode === 200) {
        const rootTransactionPoolMap = JSON.parse(body)
        console.log(
          'replace transaction pool map on a sync with',
          rootTransactionPoolMap,
        )
        transactionPool.setMap(rootTransactionPoolMap)
      }
    },
  )
}

const walletFoo = new Wallet()
const walletBar = new Wallet()

const generateWalletTransaction = ({ wallet, recipient, amount }) => {
  const transaction = wallet.createTransaction({
    amount,
    recipient,
    chain: blockchain.chain,
  })
  transactionPool.setTransaction(transaction)
}

const walletAction = () => {
  generateWalletTransaction({
    wallet: walletFoo,
    recipient: walletBar.publicKey,
    amount: 5,
  })
  // generateWalletTransaction({ wallet: walletBar, recipient: walletFoo.publicKey, amount: 50 })
}

const walletFooAction = () => {
  generateWalletTransaction({
    wallet: walletFoo,
    recipient: walletBar.publicKey,
    amount: 10,
  })
}

const walletBarAction = () => {
  generateWalletTransaction({
    wallet: walletBar,
    recipient: wallet.publicKey,
    amount: 15,
  })
}

for (let i = 0; i < 10; i++) {
  if (i % 3 === 0) {
    walletAction()
    walletFooAction()
  } else if (i % 3 === 1) {
    walletAction()
    walletBarAction()
  } else {
    walletFooAction()
    walletBarAction()
  }
  transactionMiner.mineTransactions()
}

const DEFAULT_PORT = 3000
let PEER_PORT

if (process.env.GENERATE_PEER_PORT === 'true') {
  PEER_PORT = DEFAULT_PORT + Math.ceil(Math.random() * 1000)
}

const PORT = PEER_PORT || DEFAULT_PORT
app.listen(PORT, () => {
  console.log(`listening at localhost:${PORT}`)
  if (PORT !== DEFAULT_PORT) {
    syncWithRootState()
  }
})
