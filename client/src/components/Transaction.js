import React from 'react'

function Transaction({ transaction }) {
  const { input, outputMap } = transaction
  const recipients = Object.keys(outputMap)
  const isReward = input.address === '*authorized-reward*'

  return (
    <div className='border rounded p-2 mb-2 bg-light'>
      <div className='mono small'>
        {isReward ? (
          <span className='badge text-bg-warning me-2'>Mining Reward</span>
        ) : (
          <>
            From: {`${input.address.substring(0, 20)}...`} | Balance:{' '}
            {input.amount}
          </>
        )}
      </div>
      {recipients.map((recipient) => (
        <div key={recipient} className='mt-1'>
          To: {`${recipient.substring(0, 20)}...`} | Sent:{' '}
          {outputMap[recipient]}
        </div>
      ))}
    </div>
  )
}

export default Transaction
