import { useParams } from 'react-router-dom';
import { findItem } from '../fixtures/items';
import { Page } from './Page';

export function Article() {
  const { id = '' } = useParams();
  const item = findItem(id);
  return (
    <Page title="Article">
      {item ? (
        <>
          <h1>{item.title}</h1>
          <p>{item.source}</p>
          <a href={item.url} target="_blank" rel="noreferrer">
            Open at the publisher
          </a>
        </>
      ) : (
        <p>Article not found.</p>
      )}
    </Page>
  );
}
