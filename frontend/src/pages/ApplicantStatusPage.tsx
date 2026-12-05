const cards = [
  ["Application", "Submitted", "Your application is complete and under review."],
  [
    "Examination centre",
    "City confirmed",
    "New Delhi · Final venue will appear on your admit card.",
  ],
  ["Admit card", "Position 18 of 240", "Admit cards are being generated in batches."],
  ["Result", "Not published", "Results will be available after the examination cycle."],
];

export function ApplicantStatusPage() {
  return (
    <section>
      <div className="page-heading">
        <div>
          <div className="eyebrow">Applicant dashboard</div>
          <h1>My status</h1>
        </div>
        <span className="cycle-pill">2025 examination cycle</span>
      </div>
      <div className="status-grid">
        {cards.map(([title, value, detail], index) => (
          <article className="status-card" key={title}>
            <span className="card-number">0{index + 1}</span>
            <h2>{title}</h2>
            <strong>{value}</strong>
            <p>{detail}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
