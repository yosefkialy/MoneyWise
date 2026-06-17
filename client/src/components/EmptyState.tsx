export default function EmptyState({ onUpload }: { onUpload: () => void }) {
  return (
    <div className="card mt-10 p-12 text-center max-w-2xl mx-auto">
      <div className="text-6xl">💸</div>
      <h1 className="text-2xl font-extrabold mt-4">סוף סוף תבינו לאן הלך הכסף</h1>
      <p className="text-mute mt-3 leading-relaxed">
        מעלים את דוחות החיובים החודשיים מחברות האשראי (כאל וישראכרט),
        <br />
        ו-MoneyWise מפרק אותם לקטגוריות ברורות, משווה בין חודשים ומציף תובנות —
        <br />
        איפה התייקר, מה התווסף, אילו מנויים מצטברים ומה אפשר לחתוך.
      </p>
      <button className="btn-primary mt-6 text-base !px-6 !py-3" onClick={onUpload}>
        העלאת דוחות ראשונים
      </button>
      <div className="text-xs text-mute mt-4">
        הנתונים נשמרים מקומית על המחשב שלך בלבד.
      </div>
    </div>
  );
}
