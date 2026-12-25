import Card from './Card';

const tasks = ['Read Chapter 3 RRL', 'Outline thesis intro', 'Practice math quiz'];

export default function TaskCard() {
  return (
    <Card title="Today’s Tasks">
      {tasks.map(t => <label className="task" key={t}><input type="checkbox" />{t}</label>)}
      <input aria-label="New task" placeholder="+ Add new task" />
      <p><b>Exam countdown:</b> Midterms in 3 days</p>
    </Card>
  );
}
