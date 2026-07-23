const Blockchain = require('../blockchain/blockchain')

const blockchain = new Blockchain()

blockchain.addBlock({ data: 'initial' })

console.log("first block:", blockchain.chain[blockchain.chain.length - 1]);


let prevTimestamp ,nextTimestamp, nextBlock, timeDiff, average

const time =[]

for (let i = 0; i < 10000; i++) {
  prevTimestamp = blockchain.chain[blockchain.chain.length - 1].timestamp
  blockchain.addBlock({ data: `block ${i}` })
  nextBlock = blockchain.chain[blockchain.chain.length - 1]
  nextTimestamp = nextBlock.timestamp
  timeDiff = nextTimestamp - prevTimestamp
  time.push(timeDiff)
  average = time.reduce((total, time) => total + time, 0) / time.length
  console.log(`Time diff: ${timeDiff}ms. Difficulty: ${blockchain.chain[blockchain.chain.length - 1].difficulty}. Average time: ${average}ms`)
}