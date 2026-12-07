const { tasks, feedback } = require('../miniprogram/config/invitations');
console.log(JSON.stringify([...tasks.map((task) => ({ id: task.id, text: task.speech })), ...Object.entries(feedback).map(([id, item]) => ({ id, text: item.text }))]));
