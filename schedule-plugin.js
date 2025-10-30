/**
 * KORD Schedule Plugin
 * This plugin allows you to schedule WhatsApp messages to send at specific times or days.
 * Works with formats like “7pm” or “every Monday at 8am”.
 */

const schedule = require('node-schedule')

// 🕓 List of scheduled jobs
const jobs = {}

/**
 * Parses time input like "7pm" or "every Monday at 8am"
 * and creates a valid schedule rule for node-schedule
 */
function parseScheduleInput(input) {
  input = input.trim().toLowerCase()

  if (input.startsWith('every')) {
    // Handle recurring patterns like "every monday at 8am"
    const match = input.match(/every\s+(\w+)\s+at\s+(\d{1,2})(:\d{2})?\s*(am|pm)?/)
    if (match) {
      const day = match[1]
      const hour = parseInt(match[2])
      const minute = match[3] ? parseInt(match[3].slice(1)) : 0
      const ampm = match[4] || 'am'

      const daysMap = {
        sunday: 0, monday: 1, tuesday: 2, wednesday: 3,
        thursday: 4, friday: 5, saturday: 6
      }

      let h = hour
      if (ampm === 'pm' && h < 12) h += 12
      if (ampm === 'am' && h === 12) h = 0

      return { dayOfWeek: daysMap[day], hour: h, minute }
    }
  } else {
    // Handle single time like "7pm"
    const match = input.match(/(\d{1,2})(:\d{2})?\s*(am|pm)?/)
    if (match) {
      const hour = parseInt(match[1])
      const minute = match[2] ? parseInt(match[2].slice(1)) : 0
      const ampm = match[3] || 'am'

      let h = hour
      if (ampm === 'pm' && h < 12) h += 12
      if (ampm === 'am' && h === 12) h = 0

      const now = new Date()
      const target = new Date(now)
      target.setHours(h, minute, 0, 0)
      if (target <= now) target.setDate(target.getDate() + 1)
      return { date: target }
    }
  }

  throw new Error('Invalid time format')
}

/**
 * Core command for Kord: !schedule <time> | <message>
 */
async function handleScheduleCommand(kord, message, args) {
  const input = args.join(' ')
  const [timePart, msgPart] = input.split('|').map(x => x.trim())

  if (!timePart || !msgPart) {
    await kord.reply(message.chat, '❌ Usage: !schedule <time> | <message>\nExample: !schedule every Monday at 8am | Good morning team!')
    return
  }

  try {
    const scheduleRule = parseScheduleInput(timePart)
    const chatId = message.chat
    const jobId = `${chatId}-${Date.now()}`

    let job
    if (scheduleRule.date) {
      // One-time schedule
      job = schedule.scheduleJob(scheduleRule.date, async () => {
        await kord.sendMessage(chatId, { text: msgPart })
        delete jobs[jobId]
      })
    } else {
      // Repeating schedule
      const rule = new schedule.RecurrenceRule()
      rule.dayOfWeek = scheduleRule.dayOfWeek
      rule.hour = scheduleRule.hour
      rule.minute = scheduleRule.minute

      job = schedule.scheduleJob(rule, async () => {
        await kord.sendMessage(chatId, { text: msgPart })
      })
    }

    jobs[jobId] = job
    await kord.reply(message.chat, `✅ Scheduled message:\n🕓 Time: ${timePart}\n💬 Message: ${msgPart}`)
  } catch (err) {
    await kord.reply(message.chat, '❌ Invalid time format. Try: "7pm" or "every Monday at 8am"')
  }
}

module.exports = {
  name: 'schedule',
  description: 'Schedule messages to be sent automatically',
  command: handleScheduleCommand
}
