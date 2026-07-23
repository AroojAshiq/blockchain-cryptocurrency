const bodyParser = require('body-parser')
const express = require('express')
const fs = require('fs')
const http = require('http')
const { Server } = require('socket.io')
const Blockchain = require('./blockchain/blockchain')
const PubSub = require('./app/pubsub')
const {
  createEncryptedAuthorization,
  DEFAULT_SECRET,
  getAccessSecret,
  isUsingDefaultSecret,
  requireApiAuth,
  requireSocketAuth,
} = require('./app/auth')
const request = require('request')
const TransactionPool = require('./wallet/transaction-pool')
const Wallet = require('./wallet')
const TransactionMiner = require('./app/transaction-miner')
const path = require('path')

const BLOCKCHAIN_FILE = path.join(__dirname, 'blockchain.json')

ROOT_NODE_ADDRESS = 'http://localhost:3000'
const app = express()
const server = http.createServer(app)
const io = new Server(server, {
  cors: {
    origin: '*',
    allowedHeaders: ['Authorization', 'Content-Type'],
  },
})

const blockchain = new Blockchain()
const transactionPool = new TransactionPool()
const wallet = new Wallet()

const broadcastTransactionPool = () => {
  io.emit('transactionPoolMap', transactionPool.transactionMap)
}

const broadcastMiningProgress = (progress) => {
  io.emit('miningProgress', progress)
}

const pubsub = new PubSub({
  blockchain,
  transactionPool,
  wallet,
  broadcastTransactionPool,
})
const transactionMiner = new TransactionMiner({
  blockchain,
  transactionPool,
  wallet,
  pubsub,
})
setTimeout(() => pubsub.broadcastChain(), 1000)

io.use(requireSocketAuth)

io.on('connection', (socket) => {
  console.log('socket connected', socket.id)
  socket.emit('transactionPoolMap', transactionPool.transactionMap)
})

const loadBlockchainFromFile = () => {
  try {
    if (!fs.existsSync(BLOCKCHAIN_FILE)) {
      return false
    }

    const fileChain = JSON.parse(fs.readFileSync(BLOCKCHAIN_FILE, 'utf8'))

    if (!Array.isArray(fileChain) || fileChain.length <= blockchain.chain.length) {
      return false
    }

    if (!Blockchain.isValidChain(fileChain)) {
      console.error('blockchain.json contains an invalid chain')
      return false
    }

    blockchain.chain = fileChain
    console.log(`Loaded blockchain from file (${fileChain.length} blocks)`)
    return true
  } catch (error) {
    console.error('Failed to load blockchain from file:', error.message)
    return false
  }
}

const loadedFromFile = loadBlockchainFromFile()

app.use(bodyParser.json())
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization',
  )

  if (req.method === 'OPTIONS') {
    return res.sendStatus(200)
  }

  next()
})

// Public: tells the UI whether the built-in default key applies (no secret leaked when customized).
app.get('/api/auth/info', (req, res) => {
  const usingDefault = isUsingDefaultSecret()
  res.json({
    usingDefault,
    defaultKey: usingDefault ? DEFAULT_SECRET : null,
  })
})

app.use('/api', requireApiAuth)

app.get('/api/auth/verify', (req, res) => {
  res.json({ type: 'success', message: 'Authorized' })
})

app.get('/api/blocks', (req, res) => {
  res.json(blockchain.chain)
})

app.get('/api/blocks/length', (req, res) => {
  res.json(blockchain.chain.length)
})

app.get('/api/blocks/download', (req, res) => {
  const data = JSON.stringify(blockchain.chain, null, 2)

  fs.writeFile(BLOCKCHAIN_FILE, data, (err) => {
    if (err) {
      return res
        .status(500)
        .json({ type: 'error', message: err.message })
    }

    res.download(BLOCKCHAIN_FILE, 'blockchain.json')
  })
})

app.get('/api/blocks/:id', (req, res) => {
  const { id } = req.params
  const start = (id - 1) * 5
  const end = id * 5

  res.json(blockchain.chain.slice(start, end))
})

app.post('/api/transactions', (req, res) => {
  const { amount, recipient } = req.body
  // After fresh-key rotation, the pending spend is still signed by the prior key.
  let transaction = transactionPool.existingTransaction({
    inputAddress: wallet.spendingPublicKey || wallet.publicKey,
  })
  try {
    if (transaction) {
      transaction.update({
        senderWallet: wallet.asPendingSender(),
        recipient,
        amount,
      })
    } else {
      transaction = wallet.createTransaction({
        amount,
        recipient,
        chain: blockchain.chain,
      })
    }
  } catch (error) {
    return res.status(400).json({ type: 'error', message: error.message })
  }
  transactionPool.setTransaction(transaction)
  pubsub.broadcastTransaction(transaction)
  broadcastTransactionPool()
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

app.get('/api/mine-transactions', async (req, res) => {
  try {
    await transactionMiner.mineTransactions({
      onProgress: broadcastMiningProgress,
    })
    broadcastTransactionPool()
    broadcastMiningProgress({ status: 'idle' })
    res.json({ type: 'success', message: 'Block mined' })
  } catch (error) {
    broadcastMiningProgress({ status: 'error', message: error.message })
    res.status(500).json({ type: 'error', message: error.message })
  }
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

const authorizedRequestOptions = (url) => ({
  url,
  headers: {
    Authorization: createEncryptedAuthorization(),
  },
})

const syncWithRootState = () => {
  request(
    authorizedRequestOptions(`${ROOT_NODE_ADDRESS}/api/blocks`),
    (error, response, body) => {
      if (!error && response.statusCode === 200) {
        const rootChain = JSON.parse(body)
        console.log('replace chain on a sync with', rootChain)
        blockchain.replaceChain(rootChain)
      }
    },
  )
  request(
    authorizedRequestOptions(
      `${ROOT_NODE_ADDRESS}/api/transaction-pool-map`,
    ),
    (error, response, body) => {
      if (!error && response.statusCode === 200) {
        const rootTransactionPoolMap = JSON.parse(body)
        console.log(
          'replace transaction pool map on a sync with',
          rootTransactionPoolMap,
        )
        transactionPool.setMap(rootTransactionPoolMap)
        broadcastTransactionPool()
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

const startListening = () => {
  const DEFAULT_PORT = 3000
  let PEER_PORT

  if (process.env.GENERATE_PEER_PORT === 'true') {
    PEER_PORT = DEFAULT_PORT + Math.ceil(Math.random() * 1000)
  }

  const PORT = PEER_PORT || DEFAULT_PORT
  server.listen(PORT, () => {
    console.log(`listening at localhost:${PORT}`)
    console.log(`Access key (shared default): "${getAccessSecret()}"`)
    if (PORT !== DEFAULT_PORT) {
      syncWithRootState()
    }
  })
}

const seedDemoBlocks = async () => {
  if (loadedFromFile) return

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
    await transactionMiner.mineTransactions()
  }
}

seedDemoBlocks()
  .then(() => startListening())
  .catch((error) => {
    console.error('Failed to seed demo blocks:', error)
    startListening()
  })
