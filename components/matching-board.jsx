'use client';

import { MediaImage, MediaPlayer } from './exam-media';

const optionLabel = option => option.label + (option.text ? ' · ' + option.text : '');

export default function MatchingBoard({ questions, answers, onChange, readOnly }) {
  const options = [...new Map(questions.flatMap(question => question.options ?? []).map(option => [option.id, option])).values()];
  return (
    <section className="matching-board" aria-label="Matching questions">
      {options.length > 0 && (
        <section className="matching-reference" aria-label="Shared answer choices">
          <h3>List of options</h3>
          <ul className="matching-reference-list">
            {options.map(option => (
              <li key={option.id}>
                <strong className="matching-reference-label">{option.label}</strong>
                {option.text && <span>{option.text}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {questions.map(question => {
        const selected = answers[question._id]?.selectedOptionIds?.[0] ?? '';
        const choice = question.options.find(option => option.id === selected);
        return (
          <article key={question._id} id={'question-' + question._id} className="matching-question">
            <div className="matching-prompt-title">
              <span className="question-number">{question.numbers.join('–')}</span>
              <span>{question.content.text}</span>
            </div>
            {(question.content.imageUrls ?? []).map((url, i) => <MediaImage key={i} src={url} />)}
            {(question.content.audioUrls ?? []).map((url, i) => <MediaPlayer key={i} src={url} />)}
            {readOnly ? (
              <p className="matching-answer-review">{choice ? optionLabel(choice) : 'No answer submitted'}</p>
            ) : (
              <select
                aria-label={'Answer ' + question.numbers.join('-')}
                value={selected}
                onChange={event => {
                  const value = event.target.value;
                  if (!value || question.options.some(option => option.id === value)) {
                    onChange(question._id, { selectedOptionIds: value ? [value] : [] });
                  }
                }}
              >
                <option value="">Choose an option</option>
                {question.options.map(option => (
                  <option key={option.id} value={option.id}>{optionLabel(option)}</option>
                ))}
              </select>
            )}
          </article>
        );
      })}
    </section>
  );
}
