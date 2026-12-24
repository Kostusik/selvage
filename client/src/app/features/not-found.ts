import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="shell grid items-center gap-10 pt-14 lg:grid-cols-2">
      <div><h1 class="display">Cut in the wrong place</h1><p class="mt-6 max-w-sm text-lg">There is no page at this address. It happens to everybody once.</p><p class="mt-8 flex flex-wrap gap-3"><a routerLink="/fabrics" class="btn btn-primary">See the fabrics</a><a routerLink="/" class="btn btn-line">Start again</a></p></div>
      <img src="/cloth/picnic-gingham-cherry.webp" alt="" width="640" height="800" class="mx-auto w-full max-w-md -rotate-6" />
    </section>
  `,
})
export class NotFound {}
