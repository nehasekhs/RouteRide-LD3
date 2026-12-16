import http from 'k6/http';
import {check,sleep} from 'k6';
export const options={
  stages:[{duration:'30s',target:5},{duration:'60s',target:10},{duration:'30s',target:0}],
  thresholds:{http_req_failed:['rate<0.01'],http_req_duration:['p(95)<500']}
};
export default function(){
  const base=__ENV.ROUTERIDE_URL;
  if(!base) throw new Error('Set ROUTERIDE_URL to the approved EC2 website');
  const response=http.get(`${base}/`);
  check(response,{'home HTTP 200':r=>r.status===200,'assets not server error':r=>r.status<500});
  sleep(1);
}
