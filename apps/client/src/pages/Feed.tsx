import { IonItem, IonLabel, IonList } from '@ionic/react';
import { Link } from 'react-router-dom';
import { items, newestFirst } from '../fixtures/items';
import { Page } from './Page';

export function Feed() {
  return (
    <Page title="Feed">
      <IonList>
        {newestFirst(items).map((i) => (
          <IonItem key={i.id}>
            <IonLabel>
              <h2>
                <Link to={`/article/${i.id}`}>{i.title}</Link>
              </h2>
              <p>{i.source}</p>
            </IonLabel>
          </IonItem>
        ))}
      </IonList>
    </Page>
  );
}
