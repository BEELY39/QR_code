import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SmsForm } from './sms-form.component';

describe('SmsForm', () => {
  let component: SmsForm;
  let fixture: ComponentFixture<SmsForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SmsForm]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SmsForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
