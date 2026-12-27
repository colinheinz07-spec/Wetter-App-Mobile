"""Exercise exact publisher shell against a temporary bare repository, never production."""
import gzip,json,os,pathlib,re,subprocess,tempfile
workflow=pathlib.Path(__file__).resolve().parents[1]/'.github/workflows/mobile-warnings.yml'
yml=workflow.read_text();block=yml.split('      - name: Publish the validated rolling warning grid\n        run: |\n',1)[1]
block=block.split('\n      - ',1)[0]  # isolate this exact YAML step, even with subsequent optional steps
shell='\n'.join(line[10:] for line in block.splitlines() if not line or line.startswith('          '))
assert 'git push --force-with-lease' in shell
with tempfile.TemporaryDirectory() as td:
    p=pathlib.Path(td);remote=p/'remote.git';work=p/'producer';temp=p/'run';temp.mkdir();snap=temp/'warning-snapshot';(snap/'details').mkdir(parents=True)
    def run(*cmd,cwd=None,env=None):return subprocess.check_output(cmd,cwd=cwd,env=env,stderr=subprocess.STDOUT)
    run('git','init','--bare',str(remote));run('git','init',str(work));run('git','remote','add','origin',str(remote),cwd=work)
    files=['national-risks.json.gz','national-watches.json.gz','details/risk-3-0.json.gz'];branch='refs/heads/mobile-warning-data'
    env={**os.environ,'RUNNER_TEMP':str(temp)}
    git=lambda *a:run('git','--git-dir',str(remote),*a)
    for i in [900,1200]:
        for f in files:(snap/f).write_bytes(gzip.compress(json.dumps({'schema':1,'generated':i}).encode()))
        run('bash','-e','-o','pipefail','-c',shell,cwd=work,env=env)
        head=git('rev-parse',branch).decode().strip();ptr=json.loads(git('show',head+':publication.json'));assert ptr['generated']==i
        sha=ptr['snapshot'];assert re.fullmatch('[a-f0-9]{40}',sha);assert git('rev-parse',head+'^').decode().strip()==sha
        for f in files:
            data=lambda c:git('show',c+':'+f)
            assert data(sha)==data(head);assert json.loads(gzip.decompress(data(sha)))['generated']==i
    # Reject incoherent risk/watch generation before updating the branch.
    (snap/'national-watches.json.gz').write_bytes(gzip.compress(json.dumps({'schema':1,'generated':1350}).encode()))
    try:run('bash','-e','-o','pipefail','-c',shell,cwd=work,env=env)
    except subprocess.CalledProcessError:pass
    else:raise AssertionError('mismatched publication accepted')
    assert git('rev-parse',branch).decode().strip()==head
print('PASS atomic pointer, reachable immutable parent, exact payload, mismatched generation preserves prior ref')
