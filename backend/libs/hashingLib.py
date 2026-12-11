import hashlib
import json

class HashingLib:
    def __init__(self):
        pass

    def hashString(self,inputStr,args={'salt':None,'sha512':False}):
        byteStr = inputStr.encode('utf-8')
        if args['salt'] is not None:
            byteStr += args['salt'].encode('utf-8')
        hashedObj = None
        if args['sha512']:
            hashedObj = hashlib.sha512(byteStr)
        else:
            hashedObj = hashlib.sha256(byteStr)
        return hashedObj.hexdigest()

    def hashJSON(self,inputJSON=None):
        if inputJSON is None:
            return ""
        jsonStr = json.dumps(inputJSON, sort_keys=True)
        return self.hashString(jsonStr,{'salt':None,'sha512':False})

    def passwordHash(self,password,salt=None,sha512=False):
        return self.hashString(password,{'salt':salt,'sha512':sha512})